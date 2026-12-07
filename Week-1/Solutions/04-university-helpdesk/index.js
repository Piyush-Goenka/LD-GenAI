import { createPromptAgentApp } from "../shared/agent-app.js";
import { startServer } from "../shared/http.js";
import { createChatModel } from "../shared/llm.js";
import { createHelpdeskAgent } from "./agent.js";

const llm = createChatModel({ temperature: 0.2, maxOutputTokens: 2048 });
const agent = createHelpdeskAgent(llm);

const app = createPromptAgentApp({ route: "/helpdesk/chat", label: "helpdesk", agent });
startServer(app, { name: "University Helpdesk Agent", defaultPort: 8084, route: "POST /helpdesk/chat" });
