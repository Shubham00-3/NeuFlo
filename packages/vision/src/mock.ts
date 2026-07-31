import type {
  AgentInput,
  AgentResult,
  AnalyzeInput,
  AnalyzeResult,
  VisionProvider,
} from "./provider";
import type { FrameAnalysis } from "./schemas";

const CATEGORIES = [
  "reading",
  "coding",
  "communication",
  "search",
  "reviewing",
  "writing",
  "admin",
  "navigation",
] as const;

function pickCategory(ctx: AnalyzeInput["context"]): FrameAnalysis["activityCategory"] {
  const blob = `${ctx.url ?? ""} ${ctx.title ?? ""}`.toLowerCase();
  if (blob.includes("github") || blob.includes("gitlab") || blob.includes("stackoverflow")) {
    return "coding";
  }
  if (blob.includes("mail") || blob.includes("gmail") || blob.includes("slack")) {
    return "communication";
  }
  if (blob.includes("google.com/search") || blob.includes("bing.com")) return "search";
  if (blob.includes("docs") || blob.includes("wikipedia") || blob.includes("mdn")) return "reading";
  if (ctx.previousCategory) return ctx.previousCategory as FrameAnalysis["activityCategory"];
  return CATEGORIES[Math.floor(Math.random() * CATEGORIES.length)]!;
}

function hostname(url?: string): string {
  if (!url) return "Unknown";
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "Unknown";
  }
}

/**
 * Plausible structured output without any network calls.
 * Enables zero-key demo of the full loop.
 */
export class MockVisionProvider implements VisionProvider {
  readonly name = "mock";

  async analyzeKeyframes(input: AnalyzeInput): Promise<AnalyzeResult> {
    const start = Date.now();
    const category = pickCategory(input.context);
    const site = hostname(input.context.url);
    const multi = input.frames.length > 1;
    const analysis: FrameAnalysis = {
      activityCategory: category,
      appOrSite: site.slice(0, 80),
      uiState: "content",
      visualTransition: multi ? "navigated" : "none",
      intent: `Working with ${site} (${category})`.slice(0, 160),
      entities: site
        ? [{ type: "org", value: site.slice(0, 80) }]
        : [],
      containsSensitive: false,
      summary: `User appears to be ${category} on ${site}. ${input.context.title ?? ""}`.slice(
        0,
        240,
      ),
      confidence: 0.82,
    };
    return {
      analysis,
      model: "mock",
      provider: "mock",
      inputTokens: 1200,
      outputTokens: 180,
      costUsd: 0,
      latencyMs: Date.now() - start,
      cacheHit: true,
    };
  }

  async runAgent(input: AgentInput): Promise<AgentResult> {
    const toolsUsed: string[] = [];
    let iterations = 0;
    let toolResult: unknown = null;

    // Always try search_events first for grounding
    if (input.tools.some((t) => t.name === "search_events")) {
      iterations++;
      toolsUsed.push("search_events");
      toolResult = await input.executeTool("search_events", {
        query: input.question,
        limit: 10,
      });
      input.onToken?.("Looking through your recent activity…\n");
    }

    if (input.tools.some((t) => t.name === "compute_time_breakdown") && iterations < 6) {
      iterations++;
      toolsUsed.push("compute_time_breakdown");
      await input.executeTool("compute_time_breakdown", {
        groupBy: "category",
      });
    }

    const results = toolResult as { results?: Array<{ summary?: string; intent?: string }> } | null;
    const snippets =
      results?.results
        ?.slice(0, 5)
        .map((r) => r.summary ?? r.intent ?? "")
        .filter(Boolean) ?? [];

    const answer =
      snippets.length > 0
        ? `Based on your stored activity:\n${snippets.map((s, i) => `${i + 1}. ${s}`).join("\n")}`
        : `I don't have enough stored events yet to answer "${input.question}". Browse with the extension and try again.`;

    input.onToken?.(answer);

    return {
      answer,
      iterations,
      toolsUsed,
      citations: (results?.results ?? []).slice(0, 5).map((r) => ({
        snippet: (r as { summary?: string }).summary,
      })),
    };
  }
}
