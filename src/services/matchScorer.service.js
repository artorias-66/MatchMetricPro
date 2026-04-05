const { callGroq } = require("../llm/groqClient");
const { buildMatchScorerPrompt } = require("../prompts/matchScorer.prompt");
const { parseLlmJson } = require("../utils/jsonParser");

/**
 * Validates the match result object against the expected schema.
 * @param {object} parsed
 */
function validateMatchSchema(parsed) {
  const requiredKeys = [
    "match_score",
    "matched_skills",
    "missing_skills",
    "partially_matched_skills",
    "strong_areas",
    "weak_areas",
  ];

  const missing = requiredKeys.filter((k) => !(k in parsed));
  if (missing.length > 0) {
    throw new Error(
      `Match result JSON is missing required keys: ${missing.join(", ")}`
    );
  }

  if (
    typeof parsed.match_score !== "number" ||
    parsed.match_score < 0 ||
    parsed.match_score > 100
  ) {
    throw new Error('"match_score" must be a number between 0 and 100');
  }

  const arrayFields = [
    "matched_skills",
    "missing_skills",
    "partially_matched_skills",
    "strong_areas",
    "weak_areas",
  ];
  for (const field of arrayFields) {
    if (!Array.isArray(parsed[field])) {
      throw new Error(`"${field}" must be an array`);
    }
  }
}

/**
 * Scores a candidate's resume against a job description using Groq LLM.
 *
 * @param {object} resumeJson - Parsed resume object (from parseResume).
 * @param {object} jobJson    - Parsed job object (from parseJob).
 * @param {object} [options]
 * @param {string}  [options.model]    - Override the Groq model.
 * @param {boolean} [options.validate] - Whether to validate the schema (default: true).
 * @returns {Promise<object>} - Match result with score and skill analysis.
 */
async function scoreMatch(resumeJson, jobJson, options = {}) {
  const { model, validate = true } = options;

  // 1. Build the prompt
  const prompt = buildMatchScorerPrompt(resumeJson, jobJson);

  // 2. Call Groq
  const rawOutput = await callGroq(prompt, model);

  // 3. Robustly parse
  const parsed = parseLlmJson(rawOutput);

  // 4. Validate schema
  if (validate) {
    validateMatchSchema(parsed);
  }

  return parsed;
}

module.exports = { scoreMatch };
