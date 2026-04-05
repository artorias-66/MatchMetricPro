# MatchMetric Pro

An ultra-premium, AI-powered resume and job analysis pipeline. MatchMetric Pro simulates top-tier FAANG recruiting processes, providing precise gap analysis, exact matching heuristics, and actionable optimization strategies in under 60 seconds.

![MatchMetric Pro Dashboard UI preview](docs/assets/ui_preview.png)

## Architecture

* **Frontend**: Vanilla HTML/CSS with a custom responsive design system, avoiding bloated web frameworks for maximum speed and complete style control.
* **Backend**: Node.js & Express.
* **Database**: PostgreSQL 16 (via Docker) with secure JWT-based HTTP-only cookie authentication.
* **AI Pipeline**: Groq API using `llama-3.3-70b-versatile` running a multi-step deterministic inference chain.
* **Document Processing**: Automated PDF text extraction and normalization.

## Local Setup

### 1. Prerequisites
- [Docker](https://www.docker.com/) (Required for database housing)
- [Node.js](https://nodejs.org/) v18+

### 2. Environment Configuration

Create a `.env` file in the root directory. Copy the contents of `.env.example` and assign your secrets:

```env
PORT=3000
DATABASE_URL=postgresql://postgres:postgres@localhost:5435/matchmetric
JWT_SECRET=your_super_secret_jwt_key
GROQ_API_KEY=your_groq_api_key
```

*(You can obtain a `GROQ_API_KEY` by registering at the [Groq Console](https://console.groq.com/).)*

### 3. Initialize Database
Spin up the local PostgreSQL container using Docker Compose:
```bash
docker compose up -d
```

### 4. Install Dependencies & Start
Install Node packages and run the development server via Nodemon:
```bash
npm install
npm run dev
```
Navigate to `http://localhost:3000` to begin analysis.

## Features
- **Precision Match Score**: A weighted scoring heuristics logic evaluating required skills 3× over preferred skills.
- **3-Tier Gap Analysis**: Pinpoint critical blockers, moderate needs, and minor nice-to-haves directly from raw text.
- **Action Dashboard**: Generates precise rewording recommendations and custom projects designed to bridge identified gaps.
- **Privacy By Design**: JWT auth via HTTP-only cookies prevents XSS data exfiltration. Resume data is confined to your private environment.
