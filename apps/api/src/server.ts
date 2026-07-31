import Fastify from "fastify";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import rateLimit from "@fastify/rate-limit";
import { env } from "./env";
import { authPlugin } from "./plugins/auth";
import { loggingPlugin } from "./plugins/logging";
import { healthRoutes } from "./routes/health";
import { deviceRoutes } from "./routes/devices";
import { eventRoutes } from "./routes/events";
import { frameRoutes } from "./routes/frames";
import { sessionRoutes } from "./routes/sessions";
import { usageRoutes } from "./routes/usage";
import { exportRoutes } from "./routes/export";
import { searchRoutes } from "./routes/search";
import { agentRoutes } from "./routes/agent";
import { ensureBucket } from "./services/storage";

async function main() {
  const app = Fastify({
    logger: {
      level: env.LOG_LEVEL,
      transport:
        env.NODE_ENV === "development"
          ? { target: "pino-pretty", options: { colorize: true } }
          : undefined,
    },
    bodyLimit: 2 * 1024 * 1024,
  });

  await app.register(cors, { origin: true });
  await app.register(multipart, { limits: { fileSize: 2 * 1024 * 1024 } });
  await app.register(rateLimit, {
    max: env.RATE_LIMIT_RPM,
    timeWindow: "1 minute",
    keyGenerator: (req) => req.device?.id ?? req.ip,
  });
  await app.register(loggingPlugin);
  await app.register(authPlugin);

  await app.register(healthRoutes);
  await app.register(deviceRoutes);
  await app.register(eventRoutes);
  await app.register(frameRoutes);
  await app.register(sessionRoutes);
  await app.register(usageRoutes);
  await app.register(exportRoutes);
  await app.register(searchRoutes);
  await app.register(agentRoutes);

  try {
    await ensureBucket();
  } catch (err) {
    app.log.warn({ err }, "object store not ready at boot");
  }

  await app.listen({ port: env.PORT, host: env.HOST });
  app.log.info(`NeoFlo API listening on ${env.HOST}:${env.PORT}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
