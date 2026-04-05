/**
 * Gap analyzer prompt template.
 * Replaces {{match_json}} with the serialized match result from scoreMatch().
 */

const GAP_ANALYZER_PROMPT = `You are an experienced career coach reviewing a candidate's job match results.

Analyze the gaps between the candidate and the job requirements below, and return ONLY valid JSON.

Match Data:
{{match_json}}

Output format:
{
  "critical_gaps": [],
  "moderate_gaps": [],
  "minor_gaps": [],
  "risk_assessment": "",
  "short_summary": ""
}

Field Definitions:
- "critical_gaps": skills or experience that are must-haves for the role and are completely absent
  from the candidate profile. These are deal-breakers that would likely cause ATS rejection.
  Each item should be a plain string like "Missing Node.js — core requirement for this role"

- "moderate_gaps": skills listed as required or strongly preferred that the candidate lacks or only
  partially meets. These reduce the candidate's competitiveness but are not instant rejections.
  Example: "No experience with PostgreSQL, though candidate knows MySQL"

- "minor_gaps": nice-to-have or preferred skills that are missing. Unlikely to cause rejection
  but could differentiate candidates. Example: "No Kubernetes experience (preferred, not required)"

- "risk_assessment": a single string — one of:
    "High Risk" — candidate is likely to be screened out by ATS or hiring managers
    "Moderate Risk" — candidate may pass initial screening but faces tough interview competition
    "Low Risk" — candidate is well-positioned with minor gaps that can be addressed

- "short_summary": 2-3 honest, constructive sentences. Acknowledge genuine strengths, clearly
  name the biggest gaps, and end with a specific, actionable suggestion. Be direct — do not
  sugarcoat. Do NOT start with "The candidate..."

Rules:
- Do NOT add extra text, markdown fences, or commentary — return ONLY the raw JSON object
- Be brutally honest but constructive — a candidate reading this should know exactly where they stand
- Only include gaps that are genuinely relevant to THIS specific job
- Do not repeat the same gap across multiple severity levels
- Use concise, specific language — avoid vague statements like "improve technical skills"`;

/**
 * Builds the final prompt by injecting the match result JSON.
 *
 * @param {object} matchJson - Match result object from scoreMatch().
 * @returns {string}         - Complete prompt ready for the LLM.
 */
function buildGapAnalyzerPrompt(matchJson) {
  if (!matchJson || typeof matchJson !== "object") {
    throw new Error("matchJson must be a non-null object");
  }
  return GAP_ANALYZER_PROMPT.replace(
    "{{match_json}}",
    JSON.stringify(matchJson, null, 2)
  );
}

module.exports = { buildGapAnalyzerPrompt, GAP_ANALYZER_PROMPT };
