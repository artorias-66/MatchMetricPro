const { callGroq } = require("../llm/groqClient");
const { buildJobParserPrompt } = require("../prompts/jobParser.prompt");
const { parseLlmJson } = require("../utils/jsonParser");

/**
 * Strips markdown code fences the model might accidentally include.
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
 * Validates that the parsed object matches the expected job schema.
 * @param {object} parsed
 */
function validateJobSchema(parsed) {
  const requiredKeys = [
    "role",
    "required_skills",
    "preferred_skills",
    "responsibilities",
    "experience_level",
    "keywords",
  ];

  const missing = requiredKeys.filter((k) => !(k in parsed));
  if (missing.length > 0) {
    throw new Error(
      `Parsed JSON is missing required keys: ${missing.join(", ")}`
    );
  }

  if (typeof parsed.role !== "string") {
    throw new Error('"role" must be a string');
  }
  if (typeof parsed.experience_level !== "string") {
    throw new Error('"experience_level" must be a string');
  }

  const arrayFields = [
    "required_skills",
    "preferred_skills",
    "responsibilities",
    "keywords",
  ];
  for (const field of arrayFields) {
    if (!Array.isArray(parsed[field])) {
      throw new Error(`"${field}" must be an array`);
    }
  }
}

/**
 * Parses a raw job description string into structured JSON via Groq LLM.
 *
 * @param {string} jobDescription - Raw job description text.
 * @param {object} [options]
 * @param {string}  [options.model]    - Override the Groq model.
 * @param {boolean} [options.validate] - Whether to validate the schema (default: true).
 * @returns {Promise<object>} - Structured job data.
 */
async function parseJob(jobDescription, options = {}) {
  const { model, validate = true } = options;

  if (!jobDescription || !jobDescription.trim()) {
    throw new Error("jobDescription cannot be empty");
  }

  // 1. Build the prompt
  const prompt = buildJobParserPrompt(jobDescription);

  // 2. Call Groq
  const rawOutput = await callGroq(prompt, model);

  // 3. Robustly parse
  const parsed = parseLlmJson(rawOutput);

  // 4. Validate schema
  if (validate) {
    validateJobSchema(parsed);
  }

  return parsed;
}

module.exports = { parseJob };
