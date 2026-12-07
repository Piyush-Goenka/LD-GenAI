import { startServer } from "../shared/http.js";
import { createChatModel } from "../shared/llm.js";
import { createApp } from "./app.js";

const llm = createChatModel({ temperature: 0.1, maxOutputTokens: 2048 });

const app = createApp({ llm });
startServer(app, { name: "Interview Evaluator", defaultPort: 8082, route: "POST /interview/evaluate" });
