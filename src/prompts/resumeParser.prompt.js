/**
 * Resume parser prompt template.
 * Replaces {{resume_text}} with the actual resume content.
 */

const RESUME_PARSER_PROMPT = `You are an expert resume parser.

Extract structured information from the resume below and return ONLY valid JSON.

Resume:
{{resume_text}}

Output format:
{
  "name": "",
  "skills": [],
  "projects": [
    {
      "name": "",
      "tech_stack": [],
      "description": ""
    }
  ],
  "experience": [
    {
      "role": "",
      "company": "",
      "tech_stack": [],
      "description": ""
    }
  ],
  "education": [],
  "achievements": []
}

Rules:
- Do NOT add extra text, markdown fences, or commentary
- Return ONLY the raw JSON object
- Normalize skill names (e.g., "Nodejs" → "Node.js", "JS" → "JavaScript", "Postgres" → "PostgreSQL")
- Remove duplicates across all arrays
- Infer implicit skills if strongly evident from project or experience descriptions
- If a field has no data, return an empty array [] or empty string ""
- education entries should be plain strings describing the degree, institution, and year
- achievements entries should be plain strings`;

/**
 * Builds the final prompt string by injecting the resume text.
 * @param {string} resumeText - The raw resume text to parse.
 * @returns {string} - The complete prompt ready for the LLM.
 */
function buildResumeParserPrompt(resumeText) {
  if (!resumeText || typeof resumeText !== "string") {
    throw new Error("resumeText must be a non-empty string");
  }
  return RESUME_PARSER_PROMPT.replace("{{resume_text}}", resumeText.trim());
}

module.exports = { buildResumeParserPrompt, RESUME_PARSER_PROMPT };
