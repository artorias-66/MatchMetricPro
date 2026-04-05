const Groq = require("groq-sdk");

// Default model — fast and capable for structured extraction tasks
const DEFAULT_MODEL = "llama-3.3-70b-versatile";

/**
 * Creates a configured Groq client.
 * Reads GROQ_API_KEY from environment (loaded via dotenv in entry points).
 * @returns {Groq}
 */
function createGroqClient() {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GROQ_API_KEY is not set. Add it to your .env file or environment variables."
    );
  }
  return new Groq({ apiKey });
}

/**
 * Sends a user prompt to the Groq chat completion API and returns the raw text.
 *
 * @param {string} prompt - The full prompt string.
 * @param {string} [model] - Groq model to use.
 * @returns {Promise<string>} - Raw text response from the model.
 */
async function callGroq(prompt, model = DEFAULT_MODEL) {
  const groq = createGroqClient();

  const chatCompletion = await groq.chat.completions.create({
    model,
    temperature: 0.1,   // Low temperature → deterministic, structured output
    max_tokens: 4096,
    messages: [
      {
        role: "system",
        content:
          "You are an expert resume parser. You respond ONLY with valid JSON — no prose, no markdown fences.",
      },
      {
        role: "user",
        content: prompt,
      },
    ],
  });

  return chatCompletion.choices[0]?.message?.content ?? "";
}

module.exports = { callGroq, DEFAULT_MODEL };
