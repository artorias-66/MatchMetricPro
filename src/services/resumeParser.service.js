const { callGroq } = require("../llm/groqClient");
const { buildResumeParserPrompt } = require("../prompts/resumeParser.prompt");
const { parseLlmJson } = require("../utils/jsonParser");

/**
 * Strips markdown code fences the model might accidentally include.
 * e.g., ```json { ... } ``` → { ... }
 * @param {string} text
 * @returns {string}
 */
function stripMarkdownFences(text) {
  return text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
}

/**
 * Validates that the parsed object conforms to the expected resume schema.
 * Throws a descriptive error if required keys are missing or have wrong types.
 * @param {object} parsed
 */
function validateResumeSchema(parsed) {
  const requiredKeys = [
    "name",
    "skills",
    "projects",
    "experience",
    "education",
    "achievements",
  ];

  const missing = requiredKeys.filter((k) => !(k in parsed));
  if (missing.length > 0) {
    throw new Error(
      `Parsed JSON is missing required keys: ${missing.join(", ")}`
    );
  }

  if (typeof parsed.name !== "string") {
    throw new Error('"name" must be a string');
  }

  const arrayFields = [
    "skills",
    "projects",
    "experience",
    "education",
    "achievements",
  ];
  for (const field of arrayFields) {
    if (!Array.isArray(parsed[field])) {
      throw new Error(`"${field}" must be an array`);
    }
  }
}

/**
 * Parses a resume text string into a structured JSON object via Groq LLM.
 *
 * @param {string} resumeText - Raw resume content (plain text).
 * @param {object} [options]
 * @param {string} [options.model]    - Override the Groq model.
 * @param {boolean} [options.validate] - Whether to validate the schema (default: true).
 * @returns {Promise<object>} - Structured resume data.
 */
async function parseResume(resumeText, options = {}) {
  const { model, validate = true } = options;

  if (!resumeText || !resumeText.trim()) {
    throw new Error("resumeText cannot be empty");
  }

  // 1. Build the prompt
  const prompt = buildResumeParserPrompt(resumeText);

  // 2. Call Groq
  const rawOutput = await callGroq(prompt, model);

  // 3. Robustly parse (handles unescaped newlines, trailing commas, fences)
  const parsed = parseLlmJson(rawOutput);

  // 4. Validate schema
  if (validate) {
    validateResumeSchema(parsed);
  }

  return parsed;
}

module.exports = { parseResume };
