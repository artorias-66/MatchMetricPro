const express  = require("express");
const bcrypt   = require("bcryptjs");
const { query } = require("../db/client");
const { signToken, setAuthCookie, clearAuthCookie } = require("../middleware/auth.middleware");

const router = express.Router();
const SALT_ROUNDS = 12;

// ── POST /api/auth/register ────────────────────────────────────────────────
router.post("/register", async (req, res) => {
  try {
    const { email, password, name } = req.body;

    // Validation
    if (!email || !password || !name) {
      return res.status(400).json({ error: "Name, email, and password are required" });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: "Invalid email format" });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: "Password must be at least 8 characters" });
    }

    // Check for existing user
    const existing = await query("SELECT id FROM users WHERE email = $1", [email.toLowerCase()]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: "An account with this email already exists" });
    }

    // Hash & insert
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const result = await query(
      `INSERT INTO users (email, password_hash, name)
       VALUES ($1, $2, $3)
       RETURNING id, email, name, created_at`,
      [email.toLowerCase(), passwordHash, name.trim()]
    );
    const user = result.rows[0];

    // Sign token + set cookie
    const token = signToken(user);
    setAuthCookie(res, token);

    return res.status(201).json({
      message: "Account created",
      user: { id: user.id, email: user.email, name: user.name, created_at: user.created_at },
    });
  } catch (err) {
    console.error("[auth/register]", err.message);
    return res.status(500).json({ error: "Registration failed — please try again" });
  }
});

// ── POST /api/auth/login ───────────────────────────────────────────────────
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const result = await query(
      "SELECT id, email, name, password_hash FROM users WHERE email = $1",
      [email.toLowerCase()]
    );
    const user = result.rows[0];

    if (!user) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const token = signToken(user);
    setAuthCookie(res, token);

    return res.json({
      message: "Logged in",
      user: { id: user.id, email: user.email, name: user.name },
    });
  } catch (err) {
    console.error("[auth/login]", err.message);
    return res.status(500).json({ error: "Login failed — please try again" });
  }
});

// ── POST /api/auth/logout ─────────────────────────────────────────────────
router.post("/logout", (req, res) => {
  clearAuthCookie(res);
  return res.json({ message: "Logged out" });
});

// ── GET /api/auth/me ──────────────────────────────────────────────────────
router.get("/me", async (req, res) => {
  // requireAuth applied in server.js before this route
  try {
    const result = await query(
      `SELECT id, email, name, avatar_color, created_at,
              (SELECT COUNT(*) FROM analyses WHERE user_id = $1)::int AS analyses_count
       FROM users WHERE id = $1`,
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    return res.json({ user: result.rows[0] });
  } catch (err) {
    console.error("[auth/me]", err.message);
    return res.status(500).json({ error: "Could not fetch profile" });
  }
});

// ── PATCH /api/auth/me ─────────────────────────────────────────────────────
router.patch("/me", async (req, res) => {
  try {
    const { name, avatar_color } = req.body;
    const updates = [];
    const values = [];
    let i = 1;

    if (name && name.trim()) {
      updates.push(`name = $${i++}`);
      values.push(name.trim());
    }
    if (avatar_color && /^#[0-9A-Fa-f]{6}$/.test(avatar_color)) {
      updates.push(`avatar_color = $${i++}`);
      values.push(avatar_color);
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: "No valid fields to update" });
    }

    updates.push(`updated_at = NOW()`);
    values.push(req.user.id);

    const result = await query(
      `UPDATE users SET ${updates.join(", ")} WHERE id = $${i}
       RETURNING id, email, name, avatar_color, updated_at`,
      values
    );

    return res.json({ user: result.rows[0] });
  } catch (err) {
    console.error("[auth/patch-me]", err.message);
    return res.status(500).json({ error: "Could not update profile" });
  }
});

// ── PATCH /api/auth/password ──────────────────────────────────────────────
router.patch("/password", async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: "Current and new passwords are required" });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ error: "New password must be at least 8 characters" });
    }

    const result = await query("SELECT password_hash FROM users WHERE id = $1", [req.user.id]);
    const valid = await bcrypt.compare(currentPassword, result.rows[0].password_hash);
    if (!valid) {
      return res.status(401).json({ error: "Current password is incorrect" });
    }

    const newHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    await query("UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2", [newHash, req.user.id]);

    return res.json({ message: "Password updated" });
  } catch (err) {
    console.error("[auth/password]", err.message);
    return res.status(500).json({ error: "Could not update password" });
  }
});

module.exports = router;
