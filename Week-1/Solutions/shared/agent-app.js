import { runAgent } from "./agent.js";
import {
  addFallbackHandlers,
  createJsonApp,
  readPrompt,
  sendAiFailure,
  sendBadRequest,
  sendEmptyAnswer,
} from "./http.js";

/**
 * @param {object} options
 * @param {string} options.route
 * @param {string} options.label
 * @param {import("langchain").ReactAgent} options.agent
 * @param {(body: object) => { context?: object, error?: string }} [options.readContext]
 */
export function createPromptAgentApp({ route, label, agent, readContext }) {
  const app = createJsonApp();

  app.post(route, async (req, res) => {
    const { prompt, error } = readPrompt(req.body);
    if (error) return sendBadRequest(res, error);

    let context;
    if (readContext) {
      const extra = readContext(req.body);
      if (extra.error) return sendBadRequest(res, extra.error);
      context = extra.context;
    }

    try {
      const { text } = await runAgent(agent, prompt, { label, context });

      if (!text) return sendEmptyAnswer(res, label);
      return res.json({ response: text });
    } catch (err) {
      return sendAiFailure(res, label, err);
    }
  });

  return addFallbackHandlers(app);
}
