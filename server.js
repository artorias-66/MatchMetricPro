require("dotenv").config();
const express      = require("express");
const cookieParser = require("cookie-parser");
const path         = require("path");

const { runSchema, testConnection } = require("./src/db/client");
const { requireAuth, optionalAuth } = require("./src/middleware/auth.middleware");
const authRouter     = require("./src/routes/auth.routes");
const analysisRouter = require("./src/routes/analysis.routes");

const app  = express();
const PORT = process.env.PORT || 3000;

// ── Global middleware ─────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, "public")));

// ── Auth routes ───────────────────────────────────────────
// Public: register, login, logout — no auth required
// Protected: /me, PATCH /me, PATCH /password — requireAuth applied in router
const publicAuthPaths = ['/register', '/login', '/logout'];
app.use("/api/auth", (req, res, next) => {
  const isPublic = publicAuthPaths.some(p => req.path === p || req.path.startsWith(p + '/'));
  if (isPublic) return next();
  return requireAuth(req, res, next);
}, authRouter);

// ── Analysis routes ───────────────────────────────────────
// POST — optional auth (saves to DB if logged in, works anon too)
const multer = require("multer");
const os     = require("os");
const fs     = require("fs");
const { extractTextFromPdf }      = require("./src/utils/pdfExtractor");
const { parseResume }             = require("./src/services/resumeParser.service");
const { parseJob }                = require("./src/services/jobParser.service");
const { scoreMatch }              = require("./src/services/matchScorer.service");
const { analyzeGaps }             = require("./src/services/gapAnalyzer.service");
const { generateRecommendations } = require("./src/services/recommender.service");
const { query }                   = require("./src/db/client");

const upload = multer({
  dest: os.tmpdir(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter(req, file, cb) {
    const allowed = [".pdf", ".doc", ".docx", ".txt"];
    const ext = path.extname(file.originalname).toLowerCase();
    allowed.includes(ext) ? cb(null, true) : cb(new Error(`Unsupported type: ${ext}`));
  },
});

app.post("/api/analyze", optionalAuth, upload.single("resume"), async (req, res) => {
  const tmpPath = req.file?.path;
  try {
    const { jobDescription } = req.body;
    if (!req.file) return res.status(400).json({ error: "No resume file provided" });
    if (!jobDescription?.trim() || jobDescription.trim().length < 50)
      return res.status(400).json({ error: "Job description must be at least 50 characters" });

    const ext = path.extname(req.file.originalname).toLowerCase();
    const resumeText = ext === ".pdf"
      ? await extractTextFromPdf(tmpPath)
      : fs.readFileSync(tmpPath, "utf-8");

    if (!resumeText || resumeText.trim().length < 100)
      return res.status(422).json({ error: "Could not extract enough text from the resume." });

    const resumeJson  = await parseResume(resumeText);
    const jobJson     = await parseJob(jobDescription);
    const matchResult = await scoreMatch(resumeJson, jobJson);
    const gapResult   = await analyzeGaps(matchResult);
    const recResult   = await generateRecommendations(gapResult, jobJson.role ?? "the role");

    const responseData = {
      match: matchResult, gaps: gapResult, recommendations: recResult,
      meta: { candidateName: resumeJson.name, role: jobJson.role, analyzedAt: new Date().toISOString() },
    };

    if (req.user) {
      try {
        const saved = await query(
          `INSERT INTO analyses (user_id, role, candidate_name, match_score, risk_assessment, result_json)
           VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
          [req.user.id, jobJson.role ?? null, resumeJson.name ?? null,
           matchResult.match_score ?? null, gapResult.risk_assessment ?? null, JSON.stringify(responseData)]
        );
        responseData.meta.analysisId = saved.rows[0].id;
      } catch (dbErr) { console.error("[analyze] DB save failed:", dbErr.message); }
    }

    return res.json(responseData);
  } catch (err) {
    console.error("[/api/analyze]", err.message);
    return res.status(500).json({ error: err.message });
  } finally {
    if (tmpPath && fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
  }
});

// CRUD — require auth
app.use("/api/analyses", requireAuth, analysisRouter);

// ── Health ────────────────────────────────────────────────
app.get("/api/health", (req, res) =>
  res.json({ status: "ok", engine: "2.4", timestamp: new Date().toISOString() })
);

// ── SPA fallback ──────────────────────────────────────────
app.get("/{*splat}", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// ── Boot ──────────────────────────────────────────────────
async function start() {
  console.log("\n  🎯  MatchMetric Pro  v2.4");
  console.log("  ────────────────────────────────────");
  try {
    await testConnection();
    await runSchema();
  } catch (err) {
    console.error("  ❌  Database startup failed:", err.message);
    console.error("      Run: docker compose up -d");
    process.exit(1);
  }
  app.listen(PORT, () => {
    console.log(`  🌐  http://localhost:${PORT}`);
    console.log(`  🔑  Auth:    JWT HTTP-only cookies`);
    console.log(`  🗄   DB:      PostgreSQL (Docker)`);
    console.log(`  🤖  Engine:  Groq / llama-3.3-70b-versatile\n`);
  });
}

start();
