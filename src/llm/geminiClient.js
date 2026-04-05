const { GoogleGenerativeAI } = require("@google/generative-ai");

/**
 * Singleton-style Gemini client factory.
 * Reads GEMINI_API_KEY from environment (loaded via dotenv in entry points).
 */
function createGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not set. Add it to your .env file or environment variables."
    );
  }
  return new GoogleGenerativeAI(apiKey);
}

/**
 * Sends a prompt to the Gemini model and returns the raw text response.
 *
 * @param {string} prompt - The full prompt string.
 * @param {string} [modelName="gemini-1.5-flash"] - Gemini model to use.
 * @returns {Promise<string>} - Raw text from the model.
 */
async function callGemini(prompt, modelName = "gemini-1.5-flash") {
  const genAI = createGeminiClient();
  const model = genAI.getGenerativeModel({
    model: modelName,
    generationConfig: {
      // Force lower temperature for deterministic, structured output
      temperature: 0.1,
      topP: 0.9,
      maxOutputTokens: 4096,
    },
  });

  const result = await model.generateContent(prompt);
  const response = result.response;
  return response.text();
}

module.exports = { callGemini };
