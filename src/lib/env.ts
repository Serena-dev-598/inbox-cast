import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z
    .string()
    .url()
    .default("postgresql://postgres:postgres@localhost:5432/inboxcast"),

  APP_BASE_URL: z.string().url().default("http://localhost:3000"),
  NEXTAUTH_URL: z.string().url().default("http://localhost:3000"),
  NEXTAUTH_SECRET: z
    .string()
    .min(32)
    .default("development-nextauth-secret-32-bytes!"),

  TOKEN_ENCRYPTION_KEY: z
    .string()
    .min(32)
    .default("development-encryption-key-32-char"),

  GOOGLE_CLIENT_ID: z.string().min(1).default("dev-google-client-id"),
  GOOGLE_CLIENT_SECRET: z.string().min(1).default("dev-google-client-secret"),
  MICROSOFT_CLIENT_ID: z.string().min(1).default("dev-ms-client-id"),
  MICROSOFT_CLIENT_SECRET: z.string().min(1).default("dev-ms-client-secret"),
  MICROSOFT_TENANT_ID: z.string().min(1).default("common"),

  OPENAI_API_KEY: z.string().min(1).default("dev-openai-key"),
  OPENAI_MODEL_SUMMARY: z.string().default("gpt-4o-mini"),
  OPENAI_TTS_MODEL: z.string().default("gpt-4o-mini-tts"),
  OPENAI_TTS_VOICE: z.string().default("alloy"),

  EMAIL_FETCH_LIMIT: z.coerce.number().int().min(1).max(200).default(50),
  AUDIO_STORAGE_DIR: z.string().default("./public/audio"),
});

export const env = envSchema.parse(process.env);
