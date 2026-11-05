import { z } from "zod";
const secret = z
  .string()
  .min(1)
  .refine(
    (s) => !s.startsWith("YOUR_") && !s.startsWith("GENERATE_"),
    "Replace the placeholder",
  );
const origin = z
  .string()
  .url()
  .transform((s) => new URL(s).origin);
const schema = z
  .object({
    NODE_ENV: z
      .enum(["development", "production", "test"])
      .default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    WEB_ORIGIN: origin,
    MONGODB_URI: z.string().regex(/^mongodb(?:\+srv)?:\/\//),
    MONGODB_DB: z.string().regex(/^[A-Za-z0-9_-]+$/),
    SESSION_SECRET: secret.refine(
      (s) => s.length >= 32,
      "Use a random secret of at least 32 characters",
    ),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(10).default(0),
    GOOGLE_CLIENT_ID: secret,
    GOOGLE_CLIENT_SECRET: secret,
    GOOGLE_REDIRECT_URI: z.string().url(),
    ALLOWED_GOOGLE_EMAILS: z
      .string()
      .min(1)
      .transform((s) =>
        s
          .split(",")
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean),
      )
      .refine(
        (xs) =>
          xs.length > 0 &&
          (xs.includes("*") ||
            xs.every(
              (x) =>
                z.string().email().safeParse(x).success &&
                !x.includes("your-google-email"),
            )),
        "Enter the allowed Google account email(s) or '*' to allow everyone",
      ),
    CLOUDINARY_CLOUD_NAME: secret.refine(
      (s) => /^[A-Za-z0-9_-]+$/.test(s),
      "Invalid cloud name",
    ),
    CLOUDINARY_API_KEY: secret,
    CLOUDINARY_API_SECRET: secret,
    AI_PROVIDER: z.enum(["groq", "ollama", "disabled"]).default("groq"),
    GROQ_API_KEY: z.string().default(""),
    GROQ_MODEL: z.string().default("qwen/qwen3.8-27b"),
    GROQ_VISION_MODEL: z.string().default("qwen/qwen3.8-27b"),
    OLLAMA_BASE_URL: z.string().url().default("http://localhost:11434/v1"),
    OLLAMA_MODEL: z.string().default("llama3.1"),
    OLLAMA_VISION_MODEL: z.string().default("llama3.2-vision"),
  })
  .superRefine((v, ctx) => {
    const callback = new URL(v.GOOGLE_REDIRECT_URI);
    if (
      callback.origin !== v.WEB_ORIGIN ||
      callback.pathname !== "/api/auth/google/callback"
    )
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["GOOGLE_REDIRECT_URI"],
        message: "Use WEB_ORIGIN/api/auth/google/callback",
      });
    if (v.NODE_ENV === "production" && !v.WEB_ORIGIN.startsWith("https://"))
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["WEB_ORIGIN"],
        message: "Production requires HTTPS",
      });
  });
export function loadConfig(
  source: Record<string, string | undefined> = process.env,
) {
  const result = schema.safeParse(source);
  if (!result.success)
    throw Error(
      "Configuration required:\n" +
        result.error.issues
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join("\n"),
    );
  return result.data;
}
export type Config = ReturnType<typeof loadConfig>;
