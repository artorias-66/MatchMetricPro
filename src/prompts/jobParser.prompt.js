/**
 * Job description parser prompt template.
 * Replaces {{job_description}} with the actual JD content.
 */

const JOB_PARSER_PROMPT = `You are a hiring manager analyzing a job description.

Extract key requirements and return ONLY valid JSON.

Job Description:
{{job_description}}

Output format:
{
  "role": "",
  "required_skills": [],
  "preferred_skills": [],
  "responsibilities": [],
  "experience_level": "",
  "keywords": []
}

Rules:
- Do NOT add extra text, markdown fences, or commentary — return ONLY the raw JSON object
- "role" should be the exact job title mentioned
- "required_skills" = skills explicitly marked as required, must-have, or essential
- "preferred_skills" = skills marked as nice-to-have, preferred, bonus, or a plus
- If the JD does not distinguish, use context clues (e.g. "experience in X required" vs "familiarity with Y is a plus")
- "responsibilities" = concise action-verb phrases describing what the candidate will do (max 8 items)
- "experience_level" = one of: "Entry-level", "Mid-level", "Senior", "Lead", "Manager", or "Not specified"
- "keywords" = ATS-relevant terms including: job title synonyms, technologies, domain buzzwords, certifications, and inferred soft skills
- Infer hidden expectations from language cues:
    "fast-paced environment" → add "adaptability", "time management"
    "cross-functional teams" → add "collaboration", "communication"
    "own/lead/drive" → add "ownership", "leadership"
    "startup" → add "self-starter", "resourcefulness"
- Normalize technology names (e.g. "Nodejs" → "Node.js", "Postgres" → "PostgreSQL")
- Remove duplicates across all arrays`;

/**
 * Builds the final prompt by injecting the job description text.
 * @param {string} jobDescription - Raw job description text.
 * @returns {string} - Complete prompt ready for the LLM.
 */
function buildJobParserPrompt(jobDescription) {
  if (!jobDescription || typeof jobDescription !== "string") {
    throw new Error("jobDescription must be a non-empty string");
  }
  return JOB_PARSER_PROMPT.replace(
    "{{job_description}}",
    jobDescription.trim()
  );
}

module.exports = { buildJobParserPrompt, JOB_PARSER_PROMPT };
