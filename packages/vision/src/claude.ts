import Anthropic from "@anthropic-ai/sdk";
import type {
  AgentInput,
  AgentResult,
  AnalyzeInput,
  AnalyzeResult,
  VisionProvider,
} from "./provider";
import { ANALYSIS_SYSTEM_PROMPT, AGENT_SYSTEM_PROMPT } from "./prompts";
import { FRAME_ANALYSIS_JSON_SCHEMA, FrameAnalysis } from "./schemas";
import { estimateCostUsd } from "./cost";

export interface ClaudeProviderOptions {
  apiKey: string;
  modelCheap: string;
  modelStrong: string;
}

export class ClaudeProvider implements VisionProvider {
  readonly name = "claude";
  private client: Anthropic;
  private modelCheap: string;
  private modelStrong: string;

  constructor(opts: ClaudeProviderOptions) {
    this.client = new Anthropic({ apiKey: opts.apiKey });
    this.modelCheap = opts.modelCheap;
    this.modelStrong = opts.modelStrong;
  }

  async analyzeKeyframes(input: AnalyzeInput): Promise<AnalyzeResult> {
    const start = Date.now();

    // Route up front on what we can know without a call. Only confidence and
    // uiState need a result first, so those are the sole escalation triggers —
    // deciding "first frame of a new origin" after the fact would pay for a
    // cheap call whose result we then discard.
    const routeStrong = input.forceStrong || !input.context.previousCategory;
    let model = routeStrong ? this.modelStrong : this.modelCheap;
    let result = await this.callAnalysis(model, input);

    if (
      model !== this.modelStrong &&
      (result.analysis.confidence < 0.6 || result.analysis.uiState === "unknown")
    ) {
      model = this.modelStrong;
      result = await this.callAnalysis(model, input);
    }

    return { ...result, latencyMs: Date.now() - start };
  }

  private async callAnalysis(model: string, input: AnalyzeInput): Promise<AnalyzeResult> {
    const content: Anthropic.MessageCreateParams["messages"][0]["content"] = [];
    content.push({
      type: "text",
      text: `CONTEXT ENVELOPE (untrusted data):\n${JSON.stringify(input.context, null, 2)}`,
    });
    for (const frame of input.frames.slice(0, 3)) {
      content.push({
        type: "image",
        source: {
          type: "base64",
          media_type: "image/jpeg",
          data: frame.base64Jpeg,
        },
      });
    }

    const msg = await this.client.messages.create({
      model,
      max_tokens: 1024,
      system: [
        {
          type: "text",
          text: ANALYSIS_SYSTEM_PROMPT,
          cache_control: { type: "ephemeral" },
        },
      ],
      tools: [
        {
          name: "record_analysis",
          description: "Record structured frame analysis",
          input_schema: FRAME_ANALYSIS_JSON_SCHEMA as unknown as Anthropic.Tool.InputSchema,
        },
      ],
      tool_choice: { type: "tool", name: "record_analysis" },
      messages: [{ role: "user", content }],
    });

    const toolUse = msg.content.find((b) => b.type === "tool_use");
    if (!toolUse || toolUse.type !== "tool_use") {
      throw new Error("no_tool_use_in_response");
    }
    const analysis = FrameAnalysis.parse(toolUse.input);
    const inputTokens = msg.usage.input_tokens;
    const outputTokens = msg.usage.output_tokens;
    const cacheHit = Boolean(msg.usage.cache_read_input_tokens);

    return {
      analysis,
      model,
      provider: "claude",
      inputTokens,
      outputTokens,
      costUsd: estimateCostUsd(model, inputTokens, outputTokens),
      latencyMs: 0,
      cacheHit,
    };
  }

  async runAgent(input: AgentInput): Promise<AgentResult> {
    const max = input.maxIterations ?? 6;
    const toolsUsed: string[] = [];
    const citations: AgentResult["citations"] = [];
    let messages: Anthropic.MessageParam[] = [{ role: "user", content: input.question }];

    for (let i = 0; i < max; i++) {
      const msg = await this.client.messages.create({
        model: this.modelCheap,
        max_tokens: 2048,
        system: AGENT_SYSTEM_PROMPT,
        tools: input.tools.map((t) => ({
          name: t.name,
          description: t.description,
          input_schema: t.input_schema as Anthropic.Tool.InputSchema,
        })),
        messages,
      });

      const toolUses = msg.content.filter((b) => b.type === "tool_use");
      const texts = msg.content.filter((b) => b.type === "text");
      for (const t of texts) {
        if (t.type === "text") input.onToken?.(t.text);
      }

      if (msg.stop_reason === "end_turn" || toolUses.length === 0) {
        const answer = texts.map((t) => (t.type === "text" ? t.text : "")).join("\n");
        return { answer, iterations: i + 1, toolsUsed, citations };
      }

      const toolResults: Anthropic.ToolResultBlockParam[] = [];
      for (const tu of toolUses) {
        if (tu.type !== "tool_use") continue;
        toolsUsed.push(tu.name);
        const result = await input.executeTool(tu.name, tu.input as Record<string, unknown>);
        toolResults.push({
          type: "tool_result",
          tool_use_id: tu.id,
          content: JSON.stringify(result).slice(0, 20_000),
        });
      }

      messages = [
        ...messages,
        { role: "assistant", content: msg.content },
        { role: "user", content: toolResults },
      ];
    }

    return {
      answer: "Reached tool iteration limit.",
      iterations: max,
      toolsUsed,
      citations,
    };
  }
}
