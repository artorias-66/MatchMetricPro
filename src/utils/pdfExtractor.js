const fs = require("fs");
const path = require("path");
// pdf-parse v1.x exports an async function directly
const pdfParse = require("pdf-parse");

/**
 * Extracts plain text from a PDF file.
 *
 * @param {string} filePath - Absolute or relative path to the .pdf file.
 * @returns {Promise<string>} - Extracted plain text content.
 */
async function extractTextFromPdf(filePath) {
  const absPath = path.resolve(filePath);

  if (!fs.existsSync(absPath)) {
    throw new Error(`PDF file not found: ${absPath}`);
  }

  const dataBuffer = fs.readFileSync(absPath);
  const data = await pdfParse(dataBuffer);

  const text = data.text?.trim();
  if (!text) {
    throw new Error(
      "PDF text extraction returned empty content. The file may be scanned/image-based."
    );
  }

  return text;
}

module.exports = { extractTextFromPdf };
