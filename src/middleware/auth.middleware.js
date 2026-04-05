const jwt = require("jsonwebtoken");

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) throw new Error("JWT_SECRET environment variable is not set");

/**
 * Express middleware — verifies the JWT in the `access_token` HTTP-only cookie.
 * On success: attaches `req.user = { id, email, name }` and calls next().
 * On failure: responds with 401.
 */
function requireAuth(req, res, next) {
  const token = req.cookies?.access_token;

  if (!token) {
    return res.status(401).json({ error: "Not authenticated" });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = { id: payload.sub, email: payload.email, name: payload.name };
    next();
  } catch (err) {
    return res.status(401).json({ error: "Session expired — please log in again" });
  }
}

/**
 * Optional auth — attaches req.user if token is present, but never rejects.
 * Useful for public routes that behave differently when logged in.
 */
function optionalAuth(req, res, next) {
  const token = req.cookies?.access_token;
  if (token) {
    try {
      const payload = jwt.verify(token, JWT_SECRET);
      req.user = { id: payload.sub, email: payload.email, name: payload.name };
    } catch {
      // ignore invalid tokens on optional routes
    }
  }
  next();
}

/**
 * Signs a JWT for the given user.
 * @param {{ id: string, email: string, name: string }} user
 * @returns {string} signed JWT
 */
function signToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email, name: user.name },
    JWT_SECRET,
    { expiresIn: "7d" }
  );
}

/**
 * Sets the JWT as an HTTP-only, SameSite=Strict cookie.
 * @param {object} res - Express response
 * @param {string} token - Signed JWT
 */
function setAuthCookie(res, token) {
  res.cookie("access_token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });
}

/**
 * Clears the auth cookie.
 */
function clearAuthCookie(res) {
  res.clearCookie("access_token", { httpOnly: true, sameSite: "strict" });
}

module.exports = { requireAuth, optionalAuth, signToken, setAuthCookie, clearAuthCookie };
