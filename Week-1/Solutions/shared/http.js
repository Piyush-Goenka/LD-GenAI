import express from "express";

export function createJsonApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "32kb" }));
  return app;
}

// Register these handlers after the routes.
export function addFallbackHandlers(app) {
  app.use((req, res) => {
    res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` });
  });

  // Express recognises an error handler by its four parameters.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Request body must be valid JSON" });
    }
    if (err.type === "entity.too.large") {
      return res.status(413).json({ error: "Request body is too large" });
    }
    console.error("Unexpected server error:", err);
    return res.status(500).json({ error: "Internal server error" });
  });

  return app;
}

export function startServer(app, { name, defaultPort, route }) {
  const port = Number(process.env.PORT) || defaultPort;
  app.listen(port, () => {
    console.log(`${name} running on http://localhost:${port}  ->  ${route}`);
  });
}

export function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

/**
 * @param {object} body
 * @param {Record<string, number>} rules
 * @returns {string|null} A validation error, or null.
 */
export function checkRequiredStrings(body, rules) {
  for (const [field, maxLength] of Object.entries(rules)) {
    const value = body[field];
    if (!isNonEmptyString(value)) {
      return `${field} is required and must be a non-empty string`;
    }
    if (value.trim().length > maxLength) {
      return `${field} must be at most ${maxLength} characters`;
    }
  }
  return null;
}

/** @returns {{ prompt?: string, error?: string }} */
export function readPrompt(body, maxLength = 2000) {
  if (!isPlainObject(body)) {
    return { error: "Request body must be a JSON object" };
  }
  const error = checkRequiredStrings(body, { prompt: maxLength });
  return error ? { error } : { prompt: body.prompt.trim() };
}

// Remove embedded matching tags before wrapping user text.
export function wrapUntrusted(tag, text) {
  const cleaned = String(text).replace(new RegExp(`</?${tag}\\s*>`, "gi"), "");
  return `<${tag}>\n${cleaned.trim()}\n</${tag}>`;
}

export function sendBadRequest(res, message) {
  return res.status(400).json({ error: message });
}

export function sendAiFailure(res, label, error) {
  console.error(`[${label}] AI call failed:`, error?.message ?? error);
  return res.status(502).json({ error: "AI service failed. Please try again later." });
}

export function sendEmptyAnswer(res, label) {
  console.error(`[${label}] AI returned an empty answer`);
  return res.status(502).json({ error: "AI service returned an empty answer. Please try again." });
}
