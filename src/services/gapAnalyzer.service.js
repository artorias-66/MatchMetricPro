const { callGroq } = require("../llm/groqClient");
const { buildGapAnalyzerPrompt } = require("../prompts/gapAnalyzer.prompt");
const { parseLlmJson } = require("../utils/jsonParser");

/**
 * Validates the gap analysis result against the expected schema.
 * @param {object} parsed
 */
function validateGapSchema(parsed) {
  const requiredKeys = [
    "critical_gaps",
    "moderate_gaps",
    "minor_gaps",
    "risk_assessment",
    "short_summary",
  ];

  const missing = requiredKeys.filter((k) => !(k in parsed));
  if (missing.length > 0) {
    throw new Error(
      `Gap analysis JSON is missing required keys: ${missing.join(", ")}`
    );
  }

  const arrayFields = ["critical_gaps", "moderate_gaps", "minor_gaps"];
  for (const field of arrayFields) {
    if (!Array.isArray(parsed[field])) {
      throw new Error(`"${field}" must be an array`);
    }
  }

  const validRiskLevels = ["High Risk", "Moderate Risk", "Low Risk"];
  if (!validRiskLevels.includes(parsed.risk_assessment)) {
    // Soft warning — don't throw, just normalise to closest match
    const lower = parsed.risk_assessment.toLowerCase();
    if (lower.includes("high")) parsed.risk_assessment = "High Risk";
    else if (lower.includes("low")) parsed.risk_assessment = "Low Risk";
    else parsed.risk_assessment = "Moderate Risk";
  }

  if (typeof parsed.short_summary !== "string" || !parsed.short_summary.trim()) {
    throw new Error('"short_summary" must be a non-empty string');
  }
}

/**
 * Analyzes gaps between a candidate and a job using the match result.
 *
 * @param {object} matchJson - Match result object from scoreMatch().
 * @param {object} [options]
 * @param {string}  [options.model]    - Override the Groq model.
 * @param {boolean} [options.validate] - Whether to validate the schema (default: true).
 * @returns {Promise<object>} - Gap analysis with severity tiers and risk level.
 */
async function analyzeGaps(matchJson, options = {}) {
  const { model, validate = true } = options;

  if (!matchJson || typeof matchJson !== "object") {
    throw new Error("matchJson must be a valid object from scoreMatch()");
  }

  // 1. Build the prompt
  const prompt = buildGapAnalyzerPrompt(matchJson);

  // 2. Call Groq
  const rawOutput = await callGroq(prompt, model);

  // 3. Robustly parse (fixes unescaped newlines, trailing commas, prose wrappers)
  const parsed = parseLlmJson(rawOutput);

  // 4. Validate and normalise schema
  if (validate) {
    validateGapSchema(parsed);
  }

  return parsed;
}

module.exports = { analyzeGaps };
