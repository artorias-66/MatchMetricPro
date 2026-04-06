const express = require("express");
const multer  = require("multer");
const path    = require("path");
const os      = require("os");
const fs      = require("fs");

const { query }                  = require("../db/client");
const { extractTextFromPdf }     = require("../utils/pdfExtractor");
const { parseResume }            = require("../services/resumeParser.service");
const { parseJob }               = require("../services/jobParser.service");
const { scoreMatch }             = require("../services/matchScorer.service");
const { analyzeGaps }            = require("../services/gapAnalyzer.service");
const { generateRecommendations } = require("../services/recommender.service");

const router = express.Router();

// Multer — store uploads in OS temp dir
const upload = multer({
  dest: os.tmpdir(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter(req, file, cb) {
    const allowed = [".pdf", ".doc", ".docx", ".txt"];
    const ext = path.extname(file.originalname).toLowerCase();
    allowed.includes(ext) ? cb(null, true) : cb(new Error(`Unsupported file type: ${ext}`));
  },
});

// ── POST /api/analyze ─────────────────────────────────────────────────────
router.post("/", upload.single("resume"), async (req, res) => {
  const tmpPath = req.file?.path;

  try {
    const { jobDescription } = req.body;

    if (!req.file) return res.status(400).json({ error: "No resume file provided" });
    if (!jobDescription?.trim() || jobDescription.trim().length < 50) {
      return res.status(400).json({ error: "Job description must be at least 50 characters" });
    }

    // Extract text
    const ext = path.extname(req.file.originalname).toLowerCase();
    let resumeText;
    if (ext === ".pdf") {
      resumeText = await extractTextFromPdf(tmpPath);
    } else {
      resumeText = fs.readFileSync(tmpPath, "utf-8");
    }

    if (!resumeText || resumeText.trim().length < 100) {
      return res.status(422).json({
        error: "Could not extract enough text from the resume. Make sure it's a text-based PDF.",
      });
    }

    // 5-step pipeline
    const resumeJson  = await parseResume(resumeText);
    const jobJson     = await parseJob(jobDescription);
    const matchResult = await scoreMatch(resumeJson, jobJson);
    const gapResult   = await analyzeGaps(matchResult);
    const recResult   = await generateRecommendations(gapResult, jobJson.role ?? "the role");

    const responseData = {
      match:           matchResult,
      gaps:            gapResult,
      recommendations: recResult,
      meta: {
        candidateName: resumeJson.name,
        role:          jobJson.role,
        analyzedAt:    new Date().toISOString(),
      },
    };

    // Save to DB if authenticated
    if (req.user) {
      try {
        const saved = await query(
          `INSERT INTO analyses
             (user_id, role, candidate_name, match_score, risk_assessment, result_json)
           VALUES ($1, $2, $3, $4, $5, $6)
           RETURNING id`,
          [
            req.user.id,
            jobJson.role ?? null,
            resumeJson.name ?? null,
            matchResult.match_score ?? null,
            gapResult.risk_assessment ?? null,
            JSON.stringify(responseData),
          ]
        );
        responseData.meta.analysisId = saved.rows[0].id;
      } catch (dbErr) {
        // Non-fatal — still return the result even if save fails
        console.error("[analyze] DB save failed:", dbErr.message);
      }
    }

    return res.json(responseData);
  } catch (err) {
    console.error("[/api/analyze]", err.message);
    return res.status(500).json({ error: err.message });
  } finally {
    if (tmpPath && fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
  }
});

// ── GET /api/analyses — list user's analyses ──────────────────────────────
router.get("/", async (req, res) => {
  try {
    const page  = Math.max(1, parseInt(req.query.page  ?? "1", 10));
    const limit = Math.min(50, parseInt(req.query.limit ?? "20", 10));
    const offset = (page - 1) * limit;

    const [rows, countRes] = await Promise.all([
      query(
        `SELECT id, role, candidate_name, match_score, risk_assessment, created_at
         FROM analyses
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT $2 OFFSET $3`,
        [req.user.id, limit, offset]
      ),
      query("SELECT COUNT(*)::int AS total FROM analyses WHERE user_id = $1", [req.user.id]),
    ]);

    return res.json({
      analyses: rows.rows,
      pagination: {
        total: countRes.rows[0].total,
        page,
        limit,
        pages: Math.ceil(countRes.rows[0].total / limit),
      },
    });
  } catch (err) {
    console.error("[analyses/list]", err.message);
    return res.status(500).json({ error: "Could not fetch analyses" });
  }
});

// ── GET /api/analyses/:id ─────────────────────────────────────────────────
router.get("/:id", async (req, res) => {
  try {
    const result = await query(
      "SELECT * FROM analyses WHERE id = $1 AND user_id = $2",
      [req.params.id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Analysis not found" });
    }

    return res.json({ analysis: result.rows[0] });
  } catch (err) {
    console.error("[analyses/get]", err.message);
    return res.status(500).json({ error: "Could not fetch analysis" });
  }
});

  // ── PATCH /api/analyses/:id/optimization ─────────────────────────────────
  router.patch("/:id/optimization", async (req, res) => {
    try {
      const { optimization } = req.body;

      if (!optimization || typeof optimization !== "object" || Array.isArray(optimization)) {
        return res.status(400).json({ error: "Invalid optimization payload" });
      }

      const result = await query(
        `UPDATE analyses
         SET result_json = jsonb_set(
           COALESCE(result_json, '{}'::jsonb),
           '{optimization}',
           $1::jsonb,
           true
         )
         WHERE id = $2 AND user_id = $3
         RETURNING id, result_json`,
        [JSON.stringify(optimization), req.params.id, req.user.id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: "Analysis not found" });
      }

      return res.json({
        id: result.rows[0].id,
        optimization: result.rows[0].result_json?.optimization ?? null,
      });
    } catch (err) {
      console.error("[analyses/optimization]", err.message);
      return res.status(500).json({ error: "Could not save optimization progress" });
    }
  });

// ── DELETE /api/analyses/:id ──────────────────────────────────────────────
router.delete("/:id", async (req, res) => {
  try {
    const result = await query(
      "DELETE FROM analyses WHERE id = $1 AND user_id = $2 RETURNING id",
      [req.params.id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Analysis not found" });
    }

    return res.json({ message: "Analysis deleted", id: result.rows[0].id });
  } catch (err) {
    console.error("[analyses/delete]", err.message);
    return res.status(500).json({ error: "Could not delete analysis" });
  }
});

module.exports = router;
