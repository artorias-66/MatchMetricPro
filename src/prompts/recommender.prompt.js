/**
 * Recommendation engine prompt template.
 * Replaces {{gap_json}} and {{role}} with actual data.
 */

const RECOMMENDER_PROMPT = `You are an expert career mentor helping a candidate get shortlisted for a specific role.

Based on the gap analysis below, create a concrete, actionable improvement plan.

Job Role: {{role}}

Gap Analysis:
{{gap_json}}

Return ONLY valid JSON in this exact format:
{
  "action_plan": [
    {
      "priority": "high",
      "task": "",
      "estimated_time": "",
      "resources": []
    }
  ],
  "resume_improvements": [],
  "project_suggestions": [],
  "final_verdict": ""
}

Field Definitions:

"action_plan": ordered list of concrete tasks the candidate should do NOW to close gaps.
  Each item:
  - "priority": "high" (critical gap), "medium" (moderate gap), or "low" (minor gap)
  - "task": a specific, measurable action. NOT generic. Examples:
      ✅ "Build a REST API with Node.js + Express that uses PostgreSQL with indexed queries and pagination"
      ❌ "Learn backend development"
  - "estimated_time": realistic time estimate, e.g. "3 days", "1 week", "2 weekends"
  - "resources": array of specific, real resource names or URLs. Examples:
      "Node.js official docs — https://nodejs.org/en/docs",
      "Prisma ORM with PostgreSQL — https://www.prisma.io/docs",
      "Kafka in 1 hour (YouTube — TechWorld with Nana)",
      "roadmap.sh/backend"
  Order action_plan items by priority: high → medium → low.

"resume_improvements": array of specific resume rewrite suggestions. Each item is a short
  instruction string. Examples:
  - "Add quantified impact to each experience bullet (e.g. 'reduced API latency by 30%')"
  - "Add a dedicated 'Skills' section grouping by category: Languages, Frameworks, Databases, DevOps"
  - "Move most relevant projects to top, rename them with role-relevant keywords"
  - "Remove irrelevant experience; trim descriptions to 1-2 impactful bullets each"
  NOT generic. Be specific to what's missing based on the gaps.

"project_suggestions": array of 2-3 specific project ideas that directly fill the identified gaps
  AND are impressive for this role. Each item is a plain string describing the project clearly:
  - Include the tech stack
  - Include what the project does
  - Include why it's relevant to the job
  Example: "Build a URL shortener with Node.js, PostgreSQL, and Redis (for rate limiting + caching).
    Deploy on Railway. This directly demonstrates Node.js + PostgreSQL + Redis skills the job requires."

"final_verdict": a single paragraph (3-4 sentences) — brutally honest career coach assessment.
  State the current readiness level, biggest blocker, what will move the needle most, and a
  realistic timeline before applying. Do NOT use generic phrases like "with hard work anything
  is possible". Be specific to THIS candidate and THIS role.

Rules:
- Do NOT add extra text, markdown fences, or commentary — return ONLY the raw JSON object
- Do NOT suggest generic courses like "take a Udemy course on X" — name the specific resource
- Focus on quick wins: what can be done in 1-2 weeks to dramatically improve shortlisting odds
- action_plan should have 4-6 items total across all priority levels
- project_suggestions must reference technologies missing from the candidate's profile`;

/**
 * Builds the final prompt by injecting gap analysis JSON and job role.
 *
 * @param {object} gapJson - Gap analysis result from analyzeGaps().
 * @param {string} role    - Job role title from the parsed job JSON.
 * @returns {string}       - Complete prompt ready for the LLM.
 */
function buildRecommenderPrompt(gapJson, role) {
  if (!gapJson || typeof gapJson !== "object") {
    throw new Error("gapJson must be a non-null object");
  }
  if (!role || typeof role !== "string") {
    throw new Error("role must be a non-empty string");
  }

  return RECOMMENDER_PROMPT
    .replace("{{gap_json}}", JSON.stringify(gapJson, null, 2))
    .replace("{{role}}", role.trim());
}

module.exports = { buildRecommenderPrompt, RECOMMENDER_PROMPT };
