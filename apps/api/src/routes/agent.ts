import type { FastifyPluginAsync } from "fastify";
import { AgentAskRequest } from "@neoflo/shared";
import { runAgentLoop } from "../agent/loop";

export const agentRoutes: FastifyPluginAsync = async (app) => {
  app.post("/v1/agent/ask", async (req, reply) => {
    if (!req.device) return reply.code(401).send({ error: "unauthorized" });
    const body = AgentAskRequest.parse(req.body ?? {});

    reply.raw.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });

    const write = (event: string, data: unknown) => {
      reply.raw.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    try {
      write("status", { phase: "start" });
      const result = await runAgentLoop({
        deviceId: req.device.id,
        question: body.question,
        sessionId: body.sessionId,
        timeRange: body.timeRange,
        onToken: (t) => write("token", { text: t }),
        onTool: (name, input) => write("tool", { name, input }),
      });
      write("result", result);
      write("done", { ok: true });
    } catch (err) {
      write("error", { message: String(err) });
    } finally {
      reply.raw.end();
    }
    return reply;
  });
};
