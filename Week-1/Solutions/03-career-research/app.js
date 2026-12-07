import { runAgent } from "../shared/agent.js";
import {
  addFallbackHandlers,
  checkRequiredStrings,
  createJsonApp,
  isPlainObject,
  sendAiFailure,
  sendBadRequest,
  sendEmptyAnswer,
} from "../shared/http.js";
import {
  NO_EVIDENCE_NOTE,
  buildResearchRequest,
  removeUnretrievedUrls,
  summarizeSearchEvidence,
} from "./agent.js";

const LABEL = "career";
const DEFAULT_WEEKS = 4;
const MAX_WEEKS = 12;
const MAX_SKILLS = 40;

export function validateCareerRequest(body) {
  if (!isPlainObject(body)) return { error: "Request body must be a JSON object" };

  const error = checkRequiredStrings(body, { targetRole: 100, experienceLevel: 50, location: 100 });
  if (error) return { error };

  // An empty skills list is valid for beginners.
  const { currentSkills } = body;
  if (!Array.isArray(currentSkills)) {
    return { error: "currentSkills is required and must be an array of strings (it may be empty)" };
  }
  if (currentSkills.length > MAX_SKILLS) {
    return { error: `currentSkills may contain at most ${MAX_SKILLS} items` };
  }
  if (!currentSkills.every((s) => typeof s === "string" && s.trim() && s.trim().length <= 60)) {
    return { error: "every item in currentSkills must be a non-empty string of at most 60 characters" };
  }

  let weeksAvailable = DEFAULT_WEEKS;
  if (body.weeksAvailable !== undefined && body.weeksAvailable !== null) {
    if (!Number.isInteger(body.weeksAvailable) || body.weeksAvailable < 1 || body.weeksAvailable > MAX_WEEKS) {
      return { error: `weeksAvailable, when provided, must be a whole number from 1 to ${MAX_WEEKS}` };
    }
    weeksAvailable = body.weeksAvailable;
  }

  const seen = new Set();
  const skills = [];
  for (const skill of currentSkills.map((s) => s.trim())) {
    if (!seen.has(skill.toLowerCase())) {
      seen.add(skill.toLowerCase());
      skills.push(skill);
    }
  }

  return {
    value: {
      targetRole: body.targetRole.trim(),
      currentSkills: skills,
      experienceLevel: body.experienceLevel.trim(),
      location: body.location.trim(),
      weeksAvailable,
    },
  };
}

/** @param {{ agent: import("langchain").ReactAgent }} deps */
export function createApp({ agent }) {
  const app = createJsonApp();

  app.post("/career/analyze", async (req, res) => {
    const { value, error } = validateCareerRequest(req.body);
    if (error) return sendBadRequest(res, error);

    try {
      const { text, messages } = await runAgent(agent, buildResearchRequest(value), { label: LABEL });
      if (!text) return sendEmptyAnswer(res, LABEL);

      const evidence = summarizeSearchEvidence(messages);
      console.log(
        `[${LABEL}] searches: ${evidence.searchCalls}, successful: ${evidence.successfulSearches}, ` +
          `unique URLs retrieved: ${evidence.retrievedUrls.size}`
      );

      const { text: grounded, removed } = removeUnretrievedUrls(text, evidence.retrievedUrls);
      if (removed.length) console.warn(`[${LABEL}] removed ${removed.length} URL(s) not found in search results:`, removed);

      const response = evidence.successfulSearches > 0 ? grounded : `${grounded}\n\n${NO_EVIDENCE_NOTE}`;
      return res.json({ response });
    } catch (err) {
      return sendAiFailure(res, LABEL, err);
    }
  });

  return addFallbackHandlers(app);
}
