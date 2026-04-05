const { callGroq } = require("../llm/groqClient");
const { buildRecommenderPrompt } = require("../prompts/recommender.prompt");
const { parseLlmJson } = require("../utils/jsonParser");

/**
 * Validates the recommendation result against the expected schema.
 * @param {object} parsed
 */
function validateRecommenderSchema(parsed) {
  const requiredKeys = [
    "action_plan",
    "resume_improvements",
    "project_suggestions",
    "final_verdict",
  ];

  const missing = requiredKeys.filter((k) => !(k in parsed));
  if (missing.length > 0) {
    throw new Error(
      `Recommendation JSON is missing required keys: ${missing.join(", ")}`
    );
  }

  if (!Array.isArray(parsed.action_plan) || parsed.action_plan.length === 0) {
    throw new Error('"action_plan" must be a non-empty array');
  }

  // Validate each action plan item
  const validPriorities = ["high", "medium", "low"];
  for (const [i, item] of parsed.action_plan.entries()) {
    if (!validPriorities.includes(item.priority)) {
      // Normalise if close enough
      const p = (item.priority ?? "").toLowerCase();
      item.priority = validPriorities.find((v) => p.includes(v)) ?? "medium";
    }
    if (!item.task || typeof item.task !== "string") {
      throw new Error(`action_plan[${i}].task must be a non-empty string`);
    }
    if (!Array.isArray(item.resources)) {
      item.resources = [];
    }
    if (!item.estimated_time) {
      item.estimated_time = "Varies";
    }
  }

  // Sort by priority: high → medium → low
  const order = { high: 0, medium: 1, low: 2 };
  parsed.action_plan.sort((a, b) => order[a.priority] - order[b.priority]);

  if (!Array.isArray(parsed.resume_improvements)) {
    throw new Error('"resume_improvements" must be an array');
  }
  if (!Array.isArray(parsed.project_suggestions)) {
    throw new Error('"project_suggestions" must be an array');
  }
  if (typeof parsed.final_verdict !== "string" || !parsed.final_verdict.trim()) {
    throw new Error('"final_verdict" must be a non-empty string');
  }
}

/**
 * Generates a concrete action plan based on gap analysis and job role.
 *
 * @param {object} gapJson - Gap result from analyzeGaps().
 * @param {string} role    - Job role title from parsed job JSON.
 * @param {object} [options]
 * @param {string}  [options.model]    - Override the Groq model.
 * @param {boolean} [options.validate] - Whether to validate the schema (default: true).
 * @returns {Promise<object>} - Recommendation plan.
 */
async function generateRecommendations(gapJson, role, options = {}) {
  const { model, validate = true } = options;

  if (!gapJson || typeof gapJson !== "object") {
    throw new Error("gapJson must be a valid object from analyzeGaps()");
  }
  if (!role || !role.trim()) {
    throw new Error("role cannot be empty");
  }

  // 1. Build the prompt
  const prompt = buildRecommenderPrompt(gapJson, role);

  // 2. Call Groq
  const rawOutput = await callGroq(prompt, model);

  // 3. Robustly parse
  const parsed = parseLlmJson(rawOutput);

  // 4. Validate and normalise schema
  if (validate) {
    validateRecommenderSchema(parsed);
  }

  return parsed;
}

module.exports = { generateRecommendations };
