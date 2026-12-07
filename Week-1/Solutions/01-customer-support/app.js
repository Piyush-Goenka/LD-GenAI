import {
  addFallbackHandlers,
  checkRequiredStrings,
  createJsonApp,
  isPlainObject,
  sendAiFailure,
  sendBadRequest,
  sendEmptyAnswer,
} from "../shared/http.js";
import { ALLOWED_TONES, buildSystemInstruction, buildUserContent } from "./prompt.js";

const LABEL = "support";

export function validateSupportRequest(body) {
  if (!isPlainObject(body)) return { error: "Request body must be a JSON object" };

  const error = checkRequiredStrings(body, { customerName: 80, complaint: 2000, tone: 20 });
  if (error) return { error };

  const tone = body.tone.trim().toLowerCase();
  if (!ALLOWED_TONES.includes(tone)) {
    return { error: `tone must be one of: ${ALLOWED_TONES.join(", ")}` };
  }

  return {
    value: { customerName: body.customerName.trim(), complaint: body.complaint.trim(), tone },
  };
}

/** @param {{ generateReply: (input: { systemInstruction: string, contents: string }) => Promise<string> }} deps */
export function createApp({ generateReply }) {
  const app = createJsonApp();

  app.post("/support/reply", async (req, res) => {
    const { value, error } = validateSupportRequest(req.body);
    if (error) return sendBadRequest(res, error);

    try {
      const text = await generateReply({
        systemInstruction: buildSystemInstruction(value.tone),
        contents: buildUserContent(value),
      });

      const response = typeof text === "string" ? text.trim() : "";
      if (!response) return sendEmptyAnswer(res, LABEL);
      return res.json({ response });
    } catch (err) {
      return sendAiFailure(res, LABEL, err);
    }
  });

  return addFallbackHandlers(app);
}
