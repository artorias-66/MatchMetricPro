/**
 * ATS match scorer prompt template.
 * Replaces {{parsed_resume_json}} and {{parsed_job_json}} with actual JSON strings.
 */

const MATCH_SCORER_PROMPT = `You are an ATS (Applicant Tracking System) scoring engine.

Compare the candidate profile below against the job requirements and return ONLY valid JSON.

Candidate Profile:
{{parsed_resume_json}}

Job Requirements:
{{parsed_job_json}}

Output format:
{
  "match_score": 0,
  "matched_skills": [],
  "missing_skills": [],
  "partially_matched_skills": [],
  "strong_areas": [],
  "weak_areas": []
}

Scoring Rules:
- "match_score" is an integer from 0 to 100 representing overall fit
- Required skills carry 2x the weight of preferred skills
- Penalize heavily (-8 to -12 points each) for missing required/core skills
- Penalize moderately (-3 to -5 points each) for missing preferred skills
- Reward strong project alignment: if candidate projects use the same tech stack as the job, boost score
- Reward experience match: if years of experience and seniority level align, boost score

Field definitions:
- "matched_skills": skills explicitly present in both the candidate profile and the job (exact or normalized match)
- "missing_skills": required or preferred skills from the job that are completely absent from the candidate profile
- "partially_matched_skills": skills where the candidate has related/adjacent experience but not exact (e.g. candidate knows MySQL but job wants PostgreSQL)
- "strong_areas": free-text phrases explaining where the candidate strongly fits this role (max 4)
- "weak_areas": free-text phrases explaining gaps or concerns (max 4)

Additional Rules:
- Do NOT add extra text, markdown fences, or commentary — return ONLY the raw JSON object
- Normalize skill names before comparing (e.g. "Nodejs" = "Node.js", "Postgres" = "PostgreSQL")
- Consider implicit skills: if candidate has built REST APIs, they likely know API design principles
- "partially_matched_skills" items should be plain strings like "MySQL (job requires PostgreSQL)"`;

/**
 * Builds the final prompt by injecting both JSON objects as strings.
 *
 * @param {object} resumeJson - Parsed resume object (from resumeParser.service).
 * @param {object} jobJson    - Parsed job object (from jobParser.service).
 * @returns {string}          - Complete prompt ready for the LLM.
 */
function buildMatchScorerPrompt(resumeJson, jobJson) {
  if (!resumeJson || typeof resumeJson !== "object") {
    throw new Error("resumeJson must be a non-null object");
  }
  if (!jobJson || typeof jobJson !== "object") {
    throw new Error("jobJson must be a non-null object");
  }

  return MATCH_SCORER_PROMPT
    .replace("{{parsed_resume_json}}", JSON.stringify(resumeJson, null, 2))
    .replace("{{parsed_job_json}}", JSON.stringify(jobJson, null, 2));
}

module.exports = { buildMatchScorerPrompt, MATCH_SCORER_PROMPT };
