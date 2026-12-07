import { ChatGoogle } from "@langchain/google";
import { GEMINI_MODEL, requireEnv } from "./config.js";

const apiKey = requireEnv("GEMINI_API_KEY");
console.log("STEP 1: Gemini API key is configured");

export function createChatModel({ temperature = 0.2, maxOutputTokens = 4096 } = {}) {
  const llm = new ChatGoogle({
    model: GEMINI_MODEL,
    apiKey,
    temperature,
    maxOutputTokens,
    maxRetries: 2,
  });
  console.log("STEP 2: LangChain model initialized:", GEMINI_MODEL);
  return llm;
}
