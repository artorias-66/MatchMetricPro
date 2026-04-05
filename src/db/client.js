const { Pool } = require("pg");
const fs = require("fs");
const path = require("path");

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL environment variable is not set");
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on("error", (err) => {
  console.error("[DB] Unexpected pool error:", err.message);
});

/**
 * Execute a query against the pool.
 * @param {string} text  - SQL query
 * @param {Array}  params - Parameterized values
 */
async function query(text, params) {
  const start = Date.now();
  try {
    const result = await pool.query(text, params);
    const duration = Date.now() - start;
    if (process.env.NODE_ENV !== "production" && duration > 200) {
      console.warn(`[DB] Slow query (${duration}ms): ${text.slice(0, 80)}`);
    }
    return result;
  } catch (err) {
    console.error(`[DB] Query error: ${err.message}\n  SQL: ${text.slice(0, 120)}`);
    throw err;
  }
}

/**
 * Run the schema DDL to create tables if they don't exist.
 * Called once at server startup.
 */
async function runSchema() {
  const schemaPath = path.join(__dirname, "schema.sql");
  const sql = fs.readFileSync(schemaPath, "utf-8");
  try {
    await pool.query(sql);
    console.log("  ✅  Database schema verified");
  } catch (err) {
    console.error("  ❌  Schema error:", err.message);
    throw err;
  }
}

/**
 * Test the database connection.
 */
async function testConnection() {
  const client = await pool.connect();
  try {
    await client.query("SELECT 1");
    console.log("  ✅  PostgreSQL connected");
  } finally {
    client.release();
  }
}

module.exports = { pool, query, runSchema, testConnection };
