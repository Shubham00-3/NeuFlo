import { AGENT_MAX_ITERATIONS } from "@neoflo/shared";
import { createVisionProvider } from "@neoflo/vision";
import { env } from "../env";
import { createAgentTools } from "./tools";

export async function runAgentLoop(opts: {
  deviceId: string;
  question: string;
  sessionId?: string;
  timeRange?: { from: string; to: string };
  onToken?: (t: string) => void;
  onTool?: (name: string, input: Record<string, unknown>) => void;
}) {
  const provider = createVisionProvider(env);
  const tools = createAgentTools(opts.deviceId);
  const toolMap = new Map(tools.map((t) => [t.name, t]));

  const result = await provider.runAgent({
    question: opts.question,
    maxIterations: AGENT_MAX_ITERATIONS,
    tools: tools.map((t) => ({
      name: t.name,
      description: t.description,
      input_schema: t.input_schema,
    })),
    onToken: opts.onToken,
    executeTool: async (name, input) => {
      opts.onTool?.(name, input);
      const t = toolMap.get(name);
      if (!t) return { error: "unknown_tool" };
      // device scope enforced inside each tool via closure
      return t.execute(input);
    },
  });

  return result;
}
