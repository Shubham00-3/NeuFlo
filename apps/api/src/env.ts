import { config } from "dotenv";
import { z } from "zod";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const rootEnv = resolve(dirname(fileURLToPath(import.meta.url)), "../../../.env");
config({ path: rootEnv });
config(); // also allow cwd .env

const EnvSchema = z.object({
  PORT: z.coerce.number().default(8787),
  HOST: z.string().default("0.0.0.0"),
  LOG_LEVEL: z.string().default("info"),
  NODE_ENV: z.string().default("development"),
  DATABASE_URL: z.string().default("postgres://neoflo:neoflo@127.0.0.1:5433/neoflo"),
  S3_ENDPOINT: z.string().default("http://127.0.0.1:9000"),
  S3_REGION: z.string().default("us-east-1"),
  S3_ACCESS_KEY: z.string().default("minio"),
  S3_SECRET_KEY: z.string().default("minio123"),
  S3_BUCKET: z.string().default("neoflo-frames"),
  S3_FORCE_PATH_STYLE: z
    .string()
    .default("true")
    .transform((v) => v === "true" || v === "1"),
  VISION_PROVIDER: z.enum(["mock", "claude"]).default("mock"),
  ANTHROPIC_API_KEY: z.string().optional().default(""),
  VISION_MODEL_STRONG: z.string().default("claude-sonnet-5"),
  VISION_MODEL_CHEAP: z.string().default("claude-haiku-4-5-20251001"),
  VISION_DAILY_USD_CAP: z.coerce.number().default(5),
  RATE_LIMIT_RPM: z.coerce.number().default(60),
  RATE_LIMIT_FRAMES_PER_HOUR: z.coerce.number().default(600),
});

export type Env = z.infer<typeof EnvSchema>;

export const env: Env = EnvSchema.parse(process.env);

if (!env.ANTHROPIC_API_KEY) {
  if (env.VISION_PROVIDER === "claude") {
    console.warn("[neoflo-api] ANTHROPIC_API_KEY empty — forcing VISION_PROVIDER=mock");
    (env as { VISION_PROVIDER: string }).VISION_PROVIDER = "mock";
  } else {
    console.info("[neoflo-api] Using MockVisionProvider (no ANTHROPIC_API_KEY)");
  }
}
