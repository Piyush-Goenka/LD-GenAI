import { TavilySearch } from "@langchain/tavily";
import { requireEnv } from "../shared/config.js";
import { startServer } from "../shared/http.js";
import { createChatModel } from "../shared/llm.js";
import { createCareerAgent } from "./agent.js";
import { createApp } from "./app.js";

const tavilyApiKey = requireEnv("TAVILY_API_KEY");
console.log("STEP 1: Tavily API key is configured");

const llm = createChatModel({ temperature: 0.2, maxOutputTokens: 8192 });
const searchTool = new TavilySearch({
  tavilyApiKey,
  maxResults: 5,
  topic: "general",
  searchDepth: "basic",
});

const agent = createCareerAgent({ model: llm, searchTool });

const app = createApp({ agent });
startServer(app, { name: "Career Research Assistant", defaultPort: 8083, route: "POST /career/analyze" });
