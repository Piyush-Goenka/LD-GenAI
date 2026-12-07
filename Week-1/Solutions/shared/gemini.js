import { GoogleGenAI } from "@google/genai";
import { GEMINI_MODEL, requireEnv } from "./config.js";

const apiKey = requireEnv("GEMINI_API_KEY");
console.log("STEP 1: Gemini API key is configured");

export const ai = new GoogleGenAI({ apiKey });
export const model = GEMINI_MODEL;
console.log("STEP 2: Gemini SDK client initialized with model", model);
