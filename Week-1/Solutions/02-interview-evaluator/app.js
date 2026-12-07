import { AI_TIMEOUT_MS } from "../shared/config.js";
import {
  addFallbackHandlers,
  checkRequiredStrings,
  createJsonApp,
  isNonEmptyString,
  isPlainObject,
  sendAiFailure,
  sendBadRequest,
  sendEmptyAnswer,
} from "../shared/http.js";
import { buildMessages, extractScore } from "./prompt.js";

const LABEL = "interview";

export function validateEvaluationRequest(body) {
  if (!isPlainObject(body)) return { error: "Request body must be a JSON object" };

  const error = checkRequiredStrings(body, {
    topic: 100,
    difficulty: 40,
    question: 1000,
    candidateAnswer: 5000,
  });
  if (error) return { error };

  const { referenceAnswer } = body;
  if (referenceAnswer !== undefined && referenceAnswer !== null) {
    if (!isNonEmptyString(referenceAnswer)) {
      return { error: "referenceAnswer, when provided, must be a non-empty string" };
    }
    if (referenceAnswer.trim().length > 5000) {
      return { error: "referenceAnswer must be at most 5000 characters" };
    }
  }

  return {
    value: {
      topic: body.topic.trim(),
      difficulty: body.difficulty.trim(),
      question: body.question.trim(),
      candidateAnswer: body.candidateAnswer.trim(),
      referenceAnswer: referenceAnswer?.trim() || undefined,
    },
  };
}

/** @param {{ llm: import("@langchain/core/language_models/chat_models").BaseChatModel }} deps */
export function createApp({ llm }) {
  const app = createJsonApp();

  app.post("/interview/evaluate", async (req, res) => {
    const { value, error } = validateEvaluationRequest(req.body);
    if (error) return sendBadRequest(res, error);

    try {
      const aiMessage = await llm.invoke(buildMessages(value), {
        signal: AbortSignal.timeout(AI_TIMEOUT_MS),
      });

      const response = (aiMessage?.text ?? "").trim();
      if (!response) return sendEmptyAnswer(res, LABEL);

      const score = extractScore(response);
      if (score === null) {
        console.error(`[${LABEL}] AI output had no valid "Score: N/10" line`);
        return res.status(502).json({ error: "AI service returned an invalid evaluation. Please try again." });
      }

      console.log(`[${LABEL}] evaluated "${value.question.slice(0, 60)}" -> ${score}/10`);
      return res.json({ response });
    } catch (err) {
      return sendAiFailure(res, LABEL, err);
    }
  });

  return addFallbackHandlers(app);
}
