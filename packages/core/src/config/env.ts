import "dotenv/config";
import { z } from "zod";

/**
 * Validated, typed runtime configuration.
 *
 * Server-only. Never import this module from a browser or Expo bundle.
 * Environment names follow the `.env.example` contract.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_NAME: z.string().min(1).default("FurRescue"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  API_BASE_URL: z.string().url().default("http://localhost:3000/api"),

  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  JWT_EXPIRES_IN: z.string().default("7d"),

  DATABASE_URL: z.string().min(1),
  DIRECT_URL: z.string().min(1).optional(),

  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1).optional(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1).optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  SUPABASE_STORAGE_BUCKET: z.string().default("furescue-media"),

  MAX_IMAGE_SIZE_MB: z.coerce.number().positive().default(5),
  MAX_VIDEO_DURATION_SECONDS: z.coerce.number().positive().default(30),

  // Gmail SMTP for signup verification codes. APP_PASSWORD is a Google App
  // Password (requires 2-Step Verification), not the account password.
  GMAIL_ACCOUNT: z.string().email().optional(),
  APP_PASSWORD: z.string().min(1).optional(),
  MAIL_FROM: z.string().optional(),
  SMTP_HOST: z.string().min(1).optional(),
  SMTP_PORT: z.coerce.number().int().positive().optional(),
  SMTP_SECURE: z.enum(["true", "false"]).optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `  • ${issue.path.join(".")}: ${issue.message}`)
    .join("\n");
  throw new Error(`Invalid environment configuration:\n${details}`);
}

export const env = parsed.data;
export type Env = typeof env;
