import { TavilySearch } from "@langchain/tavily";
import { createPromptAgentApp } from "../shared/agent-app.js";
import { requireEnv } from "../shared/config.js";
import { startServer } from "../shared/http.js";
import { createChatModel } from "../shared/llm.js";
import { createShoppingAgent } from "./agent.js";

const tavilyApiKey = requireEnv("TAVILY_API_KEY");
console.log("STEP 1: Tavily API key is configured");

const llm = createChatModel({ temperature: 0.2, maxOutputTokens: 4096 });
const searchTool = new TavilySearch({ tavilyApiKey, maxResults: 5, topic: "general" });

const agent = createShoppingAgent({ model: llm, searchTool });

const app = createPromptAgentApp({ route: "/shopping/chat", label: "shopping", agent });
startServer(app, { name: "Shopping Advisor Agent", defaultPort: 8086, route: "POST /shopping/chat" });
