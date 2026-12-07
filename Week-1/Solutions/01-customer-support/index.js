import { AI_TIMEOUT_MS } from "../shared/config.js";
import { ai, model } from "../shared/gemini.js";
import { startServer } from "../shared/http.js";
import { createApp } from "./app.js";

async function generateReply({ systemInstruction, contents }) {
  const result = await ai.models.generateContent({
    model,
    contents,
    config: {
      systemInstruction,
      temperature: 0.3,
      abortSignal: AbortSignal.timeout(AI_TIMEOUT_MS),
    },
  });

  return result.text ?? "";
}

const app = createApp({ generateReply });
startServer(app, { name: "Customer Support Assistant", defaultPort: 8081, route: "POST /support/reply" });
