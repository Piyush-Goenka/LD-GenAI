import { tool } from "langchain";
import * as z from "zod";
import { AVAILABLE_TOPICS, lookupUniversityInformation } from "./university.js";

export const getUniversityInformation = tool(
  async ({ topic }) => {
    console.log("Custom Tool Called: get_university_information", { topic });
    const result = lookupUniversityInformation(topic);
    console.log("Custom Tool Result:", result.found ? `found "${result.topic}"` : "not found");
    return JSON.stringify(result);
  },
  {
    name: "get_university_information",
    description:
      "Look up the official university policy for ONE topic. " +
      `Known topics: ${AVAILABLE_TOPICS.join(", ")}. ` +
      "Returns { found: true, topic, information } or { found: false, ... } when no policy exists. " +
      "Call it once per topic; for questions about several topics, call it several times.",
    schema: z.object({
      topic: z
        .string()
        .trim()
        .min(1)
        .max(100)
        .describe(`The policy topic to look up, ideally one of: ${AVAILABLE_TOPICS.join(", ")}`),
    }),
  }
);
