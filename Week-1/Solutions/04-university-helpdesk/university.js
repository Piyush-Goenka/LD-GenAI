export const universityInformation = [
  { topic: "attendance", information: "Students must maintain a minimum attendance of 75%." },
  { topic: "examination", information: "End-term examinations begin on December 15." },
  { topic: "fees", information: "The semester fee payment deadline is December 5." },
  { topic: "library", information: "The library is open from 8 AM to 10 PM." },
  { topic: "assignments", information: "Late submissions carry a penalty of 10% per day." },
  { topic: "scholarship", information: "Students with a CGPA above 9 are eligible to apply for a merit scholarship." },
];

export const AVAILABLE_TOPICS = universityInformation.map((entry) => entry.topic);

const TOPIC_ALIASES = {
  attendance: ["attendance", "attendance requirement", "minimum attendance"],
  examination: ["examination", "examinations", "exam", "exams", "end-term", "end term", "end-term exams", "exam schedule"],
  fees: ["fees", "fee", "fee payment", "fee deadline", "semester fee", "tuition"],
  library: ["library", "library hours", "library timings", "library timing"],
  assignments: ["assignments", "assignment", "late submission", "late submissions", "submission penalty"],
  scholarship: ["scholarship", "scholarships", "merit scholarship"],
};

const ALIAS_TO_TOPIC = new Map(
  Object.entries(TOPIC_ALIASES).flatMap(([topic, aliases]) => aliases.map((alias) => [alias, topic]))
);

export function normalizeTopic(topic) {
  return String(topic ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * @returns {{ found: true, topic: string, information: string }
 *         | { found: false, requestedTopic: string, message: string, availableTopics: string[] }}
 */
export function lookupUniversityInformation(topic) {
  const normalized = normalizeTopic(topic);
  const matchedTopic = ALIAS_TO_TOPIC.get(normalized);
  const entry = universityInformation.find((item) => item.topic === matchedTopic);

  if (entry) {
    return { found: true, topic: entry.topic, information: entry.information };
  }

  return {
    found: false,
    requestedTopic: normalized,
    message: "No university information is available for this topic.",
    availableTopics: AVAILABLE_TOPICS,
  };
}
