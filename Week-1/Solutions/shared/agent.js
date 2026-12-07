import { AIMessage, ToolMessage } from "langchain";
import { AI_TIMEOUT_MS } from "./config.js";

// Enforce a step limit independently of the prompt.
export const DEFAULT_RECURSION_LIMIT = 15;

export function getFinalText(messages) {
  const last = messages?.at(-1);
  if (!last || !AIMessage.isInstance(last)) return "";
  if (last.tool_calls?.length) return "";
  return (last.text ?? "").trim();
}

export function getToolMessages(messages, toolName) {
  return (messages ?? []).filter(
    (m) => ToolMessage.isInstance(m) && (!toolName || m.name === toolName)
  );
}

function preview(content, max = 220) {
  const text = typeof content === "string" ? content : JSON.stringify(content);
  return text.length > max ? `${text.slice(0, max)}...` : text;
}

export function logToolTrace(label, messages) {
  let toolCalls = 0;
  for (const message of messages ?? []) {
    if (AIMessage.isInstance(message)) {
      for (const call of message.tool_calls ?? []) {
        toolCalls += 1;
        console.log(`[${label}] tool call   -> ${call.name} ${JSON.stringify(call.args)}`);
      }
    } else if (ToolMessage.isInstance(message)) {
      // Some tools return an error payload instead of throwing.
      const failed =
        message.status === "error" ||
        (typeof message.content === "string" && /^\s*\{\s*"error"\s*:/.test(message.content));
      const status = failed ? "ERROR" : "ok";
      console.log(`[${label}] tool result <- ${message.name} (${status}) ${preview(message.content)}`);
    }
  }
  if (toolCalls === 0) console.log(`[${label}] no tools were called (answered directly)`);
}

/** @returns {Promise<{ text: string, messages: import("langchain").BaseMessage[] }>} */
export async function runAgent(agent, prompt, { label, context, recursionLimit, timeoutMs } = {}) {
  console.log(`\n[${label}] prompt: ${preview(prompt, 160)}`);

  const result = await agent.invoke(
    { messages: [{ role: "user", content: prompt }] },
    {
      recursionLimit: recursionLimit ?? DEFAULT_RECURSION_LIMIT,
      signal: AbortSignal.timeout(timeoutMs ?? AI_TIMEOUT_MS),
      ...(context ? { context } : {}),
    }
  );

  logToolTrace(label, result.messages);
  return { text: getFinalText(result.messages), messages: result.messages };
}
