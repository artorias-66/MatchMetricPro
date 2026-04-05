require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { parseResume } = require("./services/resumeParser.service");
const { parseJob } = require("./services/jobParser.service");
const { scoreMatch } = require("./services/matchScorer.service");
const { analyzeGaps } = require("./services/gapAnalyzer.service");
const { generateRecommendations } = require("./services/recommender.service");
const { extractTextFromPdf } = require("./utils/pdfExtractor");

const COMMANDS = ["parse-resume", "parse-job", "match"];

function printUsage() {
  console.error(`
Usage:
  node src/index.js parse-resume <resume.pdf|.txt>
  node src/index.js parse-job    <job.txt>
  node src/index.js match        <resume.pdf|.txt> <job.txt>
`);
}

/**
 * Reads a file as plain text, auto-extracting PDF content if needed.
 * @param {string} filePath
 * @returns {Promise<string>}
 */
async function readFileAsText(filePath) {
  const absPath = path.resolve(filePath);
  if (!fs.existsSync(absPath)) {
    throw new Error(`File not found: ${absPath}`);
  }
  const ext = path.extname(absPath).toLowerCase();
  if (ext === ".pdf") {
    console.error(`📄  Extracting text from PDF: ${absPath}`);
    const text = await extractTextFromPdf(absPath);
    console.error(`✅  Extracted ${text.length} characters from PDF`);
    return text;
  }
  console.error(`📄  Reading text file: ${absPath}`);
  return fs.readFileSync(absPath, "utf-8");
}

/**
 * Renders a visual score bar in the terminal.
 * @param {number} score - 0 to 100
 * @returns {string}
 */
function renderScoreBar(score) {
  const filled = Math.round(score / 5);
  const empty = 20 - filled;
  const bar = "█".repeat(filled) + "░".repeat(empty);
  const color =
    score >= 75 ? "\x1b[32m" : score >= 50 ? "\x1b[33m" : "\x1b[31m";
  return `${color}[${bar}] ${score}/100\x1b[0m`;
}

/**
 * Prints the full ATS + gap + recommendation report to stderr.
 * @param {object} matchResult - From scoreMatch()
 * @param {object} gapResult   - From analyzeGaps()
 * @param {object} recResult   - From generateRecommendations()
 */
function printFullReport(matchResult, gapResult, recResult) {
  const W = 60;
  const thick = "═".repeat(W);
  const thin  = "─".repeat(W);

  // ── Header ───────────────────────────────────────────────
  console.error("\n" + thick);
  console.error("  🎯  MATCHMETRIC PRO — FULL ATS REPORT");
  console.error(thick);
  console.error(`\n  Score:  ${renderScoreBar(matchResult.match_score)}\n`);

  // ── Skill breakdown ──────────────────────────────────────
  if (matchResult.matched_skills.length) {
    console.error(`  ✅  Matched Skills (${matchResult.matched_skills.length}):`);
    matchResult.matched_skills.forEach((s) => console.error(`      • ${s}`));
  }
  if (matchResult.partially_matched_skills.length) {
    console.error(`\n  🔶  Partial Matches (${matchResult.partially_matched_skills.length}):`);
    matchResult.partially_matched_skills.forEach((s) => console.error(`      • ${s}`));
  }
  if (matchResult.missing_skills.length) {
    console.error(`\n  ❌  Missing Skills (${matchResult.missing_skills.length}):`);
    matchResult.missing_skills.forEach((s) => console.error(`      • ${s}`));
  }
  if (matchResult.strong_areas.length) {
    console.error(`\n  💪  Strong Areas:`);
    matchResult.strong_areas.forEach((s) => console.error(`      • ${s}`));
  }
  if (matchResult.weak_areas.length) {
    console.error(`\n  ⚠️   Weak Areas:`);
    matchResult.weak_areas.forEach((s) => console.error(`      • ${s}`));
  }

  // ── Gap analysis ─────────────────────────────────────────
  console.error("\n" + thin);
  const riskColors = {
    "High Risk":     "\x1b[31m",
    "Moderate Risk": "\x1b[33m",
    "Low Risk":      "\x1b[32m",
  };
  const riskColor = riskColors[gapResult.risk_assessment] ?? "\x1b[0m";
  console.error(`\n  🔍  Risk Level: ${riskColor}${gapResult.risk_assessment}\x1b[0m`);

  if (gapResult.critical_gaps.length) {
    console.error(`\n  🚨  Critical Gaps:`);
    gapResult.critical_gaps.forEach((g) => console.error(`      • ${g}`));
  }
  if (gapResult.moderate_gaps.length) {
    console.error(`\n  🟡  Moderate Gaps:`);
    gapResult.moderate_gaps.forEach((g) => console.error(`      • ${g}`));
  }
  if (gapResult.minor_gaps.length) {
    console.error(`\n  🔵  Minor Gaps:`);
    gapResult.minor_gaps.forEach((g) => console.error(`      • ${g}`));
  }
  console.error(`\n  📝  Summary:  ${gapResult.short_summary}`);

  // ── Recommendations ──────────────────────────────────────
  console.error("\n" + thin);
  console.error("\n  🗺️   ACTION PLAN");

  const priorityIcon = { high: "🔴", medium: "🟡", low: "🟢" };
  recResult.action_plan.forEach((item, i) => {
    const icon = priorityIcon[item.priority] ?? "⚪";
    console.error(`\n  ${icon}  [${item.priority.toUpperCase()}] ${item.task}`);
    console.error(`      ⏱  ${item.estimated_time}`);
    if (item.resources.length) {
      console.error(`      📚 Resources:`);
      item.resources.forEach((r) => console.error(`         › ${r}`));
    }
  });

  if (recResult.resume_improvements.length) {
    console.error(`\n  📄  Resume Improvements:`);
    recResult.resume_improvements.forEach((r) => console.error(`      • ${r}`));
  }

  if (recResult.project_suggestions.length) {
    console.error(`\n  🛠️   Project Ideas:`);
    recResult.project_suggestions.forEach((p) => console.error(`      • ${p}`));
  }

  // ── Final verdict ────────────────────────────────────────
  console.error("\n" + thin);
  console.error(`\n  🏁  Final Verdict:`);
  console.error(`      ${recResult.final_verdict}`);
  console.error("\n" + thick + "\n");
}

async function main() {
  const args = process.argv.slice(2);
  const command = args[0];

  if (!command || !COMMANDS.includes(command)) {
    console.error(`❌  Unknown command: "${command ?? ""}"`);
    printUsage();
    process.exit(1);
  }

  try {
    // ── parse-resume ─────────────────────────────────────────
    if (command === "parse-resume") {
      if (!args[1]) { console.error("❌  Provide a resume file path."); printUsage(); process.exit(1); }
      const text = await readFileAsText(args[1]);
      console.error("🤖  Parsing resume with Groq...\n");
      const result = await parseResume(text);
      console.log(JSON.stringify(result, null, 2));
    }

    // ── parse-job ─────────────────────────────────────────────
    else if (command === "parse-job") {
      if (!args[1]) { console.error("❌  Provide a job description file path."); printUsage(); process.exit(1); }
      const text = await readFileAsText(args[1]);
      console.error("🤖  Parsing job description with Groq...\n");
      const result = await parseJob(text);
      console.log(JSON.stringify(result, null, 2));
    }

    // ── match ─────────────────────────────────────────────────
    else if (command === "match") {
      if (!args[1] || !args[2]) {
        console.error("❌  Provide both a resume and a job description file.");
        printUsage();
        process.exit(1);
      }

      // Step 1: Parse resume
      const resumeText = await readFileAsText(args[1]);
      console.error("🤖  Step 1/5 — Parsing resume...");
      const resumeJson = await parseResume(resumeText);

      // Step 2: Parse job description
      const jobText = await readFileAsText(args[2]);
      console.error("🤖  Step 2/5 — Parsing job description...");
      const jobJson = await parseJob(jobText);

      // Step 3: Score the match
      console.error("🤖  Step 3/5 — Scoring match...");
      const matchResult = await scoreMatch(resumeJson, jobJson);

      // Step 4: Analyze gaps
      console.error("🤖  Step 4/5 — Analyzing gaps...");
      const gapResult = await analyzeGaps(matchResult);

      // Step 5: Generate recommendations
      console.error("🤖  Step 5/5 — Generating recommendations...");
      const recResult = await generateRecommendations(gapResult, jobJson.role);

      // Print combined human-readable report to stderr
      printFullReport(matchResult, gapResult, recResult);

      // Output combined JSON to stdout (pipe-friendly)
      console.log(JSON.stringify({
        match:           matchResult,
        gaps:            gapResult,
        recommendations: recResult,
      }, null, 2));
    }
  } catch (err) {
    console.error(`\n❌  Error: ${err.message}`);
    process.exit(1);
  }
}

main();
