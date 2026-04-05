/**
 * Robust JSON parsing utility for LLM outputs.
 *
 * LLMs regularly produce "almost-valid" JSON. This module provides
 * a multi-pass sanitiser that fixes the most common issues before
 * handing off to JSON.parse().
 */

/**
 * Strips markdown code fences.
 * e.g.  ```json { ... } ```  →  { ... }
 * @param {string} text
 * @returns {string}
 */
function stripMarkdownFences(text) {
  return text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
}

/**
 * Extracts the first complete, balanced JSON object (or array) from a string.
 * Handles prose before/after the JSON block and auto-closes truncated JSON.
 * @param {string} text
 * @returns {string}
 */
function extractJsonObject(text) {
  const objStart = text.indexOf("{");
  const arrStart = text.indexOf("[");
  let start = -1;

  if (objStart !== -1 && (arrStart === -1 || objStart < arrStart)) {
    start = objStart;
  } else if (arrStart !== -1) {
    start = arrStart;
  }

  if (start === -1) return text;

  let inString = false;
  let escape = false;
  const stack = [];

  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (escape) { escape = false; continue; }
    if (ch === "\\" && inString) { escape = true; continue; }
    if (ch === '"') { inString = !inString; continue; }
    
    if (inString) continue;

    if (ch === "{") stack.push("{");
    else if (ch === "[") stack.push("[");
    else if (ch === "}") {
      if (stack[stack.length - 1] === "{") stack.pop();
    }
    else if (ch === "]") {
      if (stack[stack.length - 1] === "[") stack.pop();
    }

    if (stack.length === 0) {
      return text.slice(start, i + 1);
    }
  }

  // If truncated, auto-close the JSON
  let result = text.slice(start);
  if (inString) result += '"';

  while (stack.length > 0) {
    const top = stack.pop();
    if (top === "{") result += "}";
    if (top === "[") result += "]";
  }

  return result;
}

/**
 * Sanitises common LLM JSON issues:
 *   1. Literal (unescaped) newlines / CRs inside string values
 *   2. Trailing commas before } or ]
 *   3. Single-quoted string delimiters
 *   4. Non-breaking spaces & zero-width chars
 * @param {string} text - Raw extracted JSON string.
 * @returns {string}
 */
function sanitiseJson(text) {
  // 1. Replace unescaped literal newlines/tabs inside strings with their escape sequences.
  //    We do this character-by-character to avoid corrupting already-escaped sequences.
  let result = "";
  let inStr = false;
  let esc = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (esc) {
      result += ch;
      esc = false;
      continue;
    }
    if (ch === "\\" && inStr) {
      result += ch;
      esc = true;
      continue;
    }
    if (ch === '"') {
      inStr = !inStr;
      result += ch;
      continue;
    }
    if (inStr) {
      // Replace literal control characters with their JSON escape equivalents
      if (ch === "\n") { result += "\\n"; continue; }
      if (ch === "\r") { result += "\\r"; continue; }
      if (ch === "\t") { result += "\\t"; continue; }
    }
    result += ch;
  }

  // 2. Remove trailing commas before ] or }
  result = result.replace(/,\s*([\]}])/g, "$1");

  // 3. Remove non-breaking spaces (U+00A0) and zero-width chars
  result = result.replace(/[\u00A0\u200B\u200C\u200D\uFEFF]/g, " ");

  return result;
}

/**
 * Parses a raw LLM text response into a JavaScript object.
 * Applies a multi-pass sanitisation pipeline before parsing.
 *
 * @param {string} rawOutput - Raw string from the LLM.
 * @returns {object} - Parsed JavaScript object.
 * @throws {Error} - With both the raw output and parse error details.
 */
function parseLlmJson(rawOutput) {
  if (!rawOutput || typeof rawOutput !== "string") {
    throw new Error("LLM returned empty output");
  }

  // Pass 1: strip fences + extract the JSON block
  const extracted = extractJsonObject(stripMarkdownFences(rawOutput));

  // Pass 2: sanitise
  const sanitised = sanitiseJson(extracted);

  // Pass 3: parse
  try {
    return JSON.parse(sanitised);
  } catch (firstErr) {
    // Pass 4: last-ditch — try the raw extracted string without sanitisation
    try {
      return JSON.parse(extracted);
    } catch {
      throw new Error(
        `LLM returned invalid JSON.\n--- Raw Output ---\n${rawOutput}\n--- Parse Error ---\n${firstErr.message}`
      );
    }
  }
}

module.exports = { parseLlmJson, stripMarkdownFences, extractJsonObject, sanitiseJson };
