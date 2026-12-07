import "dotenv/config";

export function requireEnv(name) {
  const value = process.env[name];
  if (!value || !value.trim()) {
    throw new Error(`Missing ${name} in .env (copy .env.example to .env and fill it in)`);
  }
  return value.trim();
}

export const GEMINI_MODEL = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

export const AI_TIMEOUT_MS = 90_000;
