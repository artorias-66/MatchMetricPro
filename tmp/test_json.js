const { parseLlmJson } = require('../src/utils/jsonParser.js');

const raw = `{
  "critical_gaps": [
    "Missing Kafka — core requirement for this role",
    "Missing RabbitMQ — core requirement for this role"
  ],
  "moderate_gaps": [
    "No direct experience with MySQL, though candidate knows PostgreSQL"
  ],
  "minor_gaps": [
    "No experience with Kubernetes or AWS services (preferred, not required)",
    "Limited experience with GraphQL (nice-to-have)"
  ],
  "risk_assessment": "Moderate Risk",
  "short_summary": "This candidate excels in Node.js, Express.js, and PostgreSQL, with strong experience in designing high-performance APIs. However, they lack critical experience with Kafka and RabbitMQ, which are must-haves for this role. To become a stronger candidate, they should prioritize learning Kafka and RabbitMQ, and consider gaining experience with MySQL to enhance their competitiveness.`;

try {
  const parsed = parseLlmJson(raw);
  console.log("Success parses as:", parsed);
} catch (e) {
  console.error("FAIL", e);
}
