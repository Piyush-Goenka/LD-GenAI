import { createPromptAgentApp } from "../shared/agent-app.js";
import { startServer } from "../shared/http.js";
import { createChatModel } from "../shared/llm.js";
import { createExpenseAgent, readExpenseContext } from "./agent.js";
import { MONTHLY_BUDGET, createExpenseStore } from "./expenses.js";
import { createExpenseTools } from "./tools.js";

const expenses = createExpenseStore();

const llm = createChatModel({ temperature: 0.2, maxOutputTokens: 2048 });
const tools = createExpenseTools({ expenses, budget: MONTHLY_BUDGET });
const agent = createExpenseAgent(llm, tools);

const app = createPromptAgentApp({
  route: "/expenses/chat",
  label: "expenses",
  agent,
  readContext: readExpenseContext,
});
startServer(app, { name: "Smart Expense Assistant", defaultPort: 8085, route: "POST /expenses/chat" });
