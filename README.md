# InterviewAI

InterviewAI is a mock interview app with a React client, Node.js API, and Python AI service. Candidates can answer technical and behavioral questions by text or browser speech, work in a Monaco coding editor, run supported snippets in isolated Docker containers, and review an AI-generated scorecard. The interview adapts the next question's difficulty using the previous answer score. A camera-based head-pose heuristic flags sustained head turns as possible attention events.

[![CI](https://github.com/Japmanpreet-ctrl/interviewai/actions/workflows/ci.yml/badge.svg)](https://github.com/Japmanpreet-ctrl/interviewai/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/React-19.2-61DAFB?logo=react&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933?logo=nodedotjs&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white)

## Demo

- Live link: _Add deployed URL_
- Demo GIF: _Add recorded demo GIF_
- Screenshots to capture:
  1. Landing page
  2. Interview room showing a question and voice controls
  3. Coding editor with a Quick Run result
  4. Interview room showing a proctoring flag
  5. Structured feedback report

## Features

- **Interview sessions:** Set up a role and interview type, then answer generated technical or behavioral questions in sequence.
- **Coding environment:** Monaco editor with language-specific drafts and starter templates. Quick Run executes JavaScript, Python, and C++ in short-lived Docker containers. Java is available in the editor but not Quick Run.
- **Voice interaction:** Browser speech synthesis reads questions aloud; browser speech recognition can transcribe an answer into the response field. Availability depends on browser support and permissions.
- **Adaptive questioning:** After a scored answer, the next prepared question is rewritten for a target difficulty based on that score. The current score thresholds and boundaries are documented below.
- **Camera attention checks:** The browser estimates head orientation from face landmarks and raises a `looking_away` event when a turn persists past the configured duration. This estimates head direction, not eye gaze or intent.
- **Structured feedback:** The AI service returns validated confidence, communication, correctness, final score (0–10), and written feedback. The report page presents the scorecard and can export a PDF.
- **Accounts and history:** Firebase Google sign-in tokens are verified by the API; MongoDB stores users, interview answers, feedback, and reports.

## Architecture

```mermaid
flowchart LR
  Browser[React client<br/>Vite, Firebase Auth, MediaPipe, Monaco] -->|HTTP + session cookie| API[Node.js / Express API]
  API -->|Mongoose| DB[(MongoDB)]
  API -->|Authenticated JSON requests| AI[Python / FastAPI AI service]
  AI -->|Chat completions| LLM[OpenRouter provider]
  API -->|Docker CLI, no network per runner| Runner[Short-lived code runner containers]
  Browser -->|Camera and browser speech APIs| Local[Browser device APIs]
```

The browser calls the Node API. Node verifies Firebase ID tokens, manages session cookies and application data, and calls the internal Python service for question generation, answer scoring, and related AI tasks. Python makes outbound OpenRouter requests. MongoDB stores application records. The runner is invoked by the Node process through the Docker CLI.

## Tech stack

| Area              | Technology                                                                                                             |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Browser app       | React 19.2.4, React DOM 19.2.4, Vite 7.3.8, JavaScript (ES modules)                                                    |
| UI and state      | Tailwind CSS 4.1, Redux Toolkit 2.11, React Redux 9.2, React Router 7.13, Motion 12.34                                 |
| Editor and camera | `@monaco-editor/react` 4.7, MediaPipe Tasks Vision 0.10.34                                                             |
| Browser services  | Firebase JS SDK 12.9, Web Speech API where supported                                                                   |
| API               | Node.js 22.12+, Express 5.2.1, Mongoose 9.13.4                                                                         |
| API integrations  | Axios 1.22, Firebase ID token verification with `jsonwebtoken` 9.0 and Node crypto, Razorpay SDK 2.9, `pdfjs-dist` 5.4 |
| AI service        | Python 3.11+, FastAPI 0.168, HTTPX 0.29, Uvicorn 0.56                                                                  |
| AI provider       | OpenRouter chat completions API                                                                                        |
| Database          | MongoDB 8 in Compose; MongoDB-compatible URI for manual setup                                                          |
| Code execution    | Docker Engine; runner images are Node 24 Alpine, Python 3.13 Alpine, and GCC 14                                        |
| Quality and CI    | ESLint 9, Ruff 0.17, Prettier 3.10, GitHub Actions                                                                     |

JavaScript dependency versions above are the lockfile-resolved versions for the repository snapshot; manifests use semver ranges. Python service dependencies are pinned in `ai-service/requirements.txt` and `requirements-dev.txt`.

## How adaptive difficulty works

The initial question set retains the existing level sequence. When an answer is scored, the API uses that score and the previous question's level to choose the next level: below 4/10 moves down one level, 4–7/10 keeps the level, and 8/10 or higher moves up one level. The result is bounded to `easy`, `medium`, or `hard`. The Python-backed AI request rewrites the next prepared question to that target while preserving its topic, type, and coding requirement. If adaptation fails, the prepared question remains available with its original level. These thresholds are implementation rules, not evidence of measured learning outcomes.

## How camera attention checks work

When camera permission and the MediaPipe face-landmark model are available, the browser estimates head yaw and pitch from normalized landmark positions. It treats absolute yaw above `0.16` or absolute pitch above `0.2` as a possible look-away and activates that warning after `1,800 ms` of sustained detection. Face count, camera permission, and tab visibility have separate checks. The fallback face detector cannot estimate orientation. Events are computed in the browser and submitted to the API; they are heuristic, client-reported signals and do not establish gaze, identity, or misconduct.

## Prerequisites

- Node.js 22.12 or later and npm
- Python 3.11 or later
- MongoDB (local or remote) for manual development, or Docker Engine with Compose for the container setup
- An OpenRouter API key
- Firebase web app configuration and a Firebase project with Google sign-in enabled
- Razorpay credentials only if testing payment flows
- Docker Engine for Quick Run (JavaScript, Python, and C++)

## Configuration

Copy the relevant example files and fill in values. The root `.env` is for Docker Compose; the service `.env` files are used by manual runs.

| File              | Variables                                                                                                                                                                                                                                                                                                                                                    |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Root `.env`       | `CLIENT_PORT`, `API_PORT`, `CLIENT_ORIGIN`, `VITE_API_URL`, `VITE_FIREBASE_APIKEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_RAZORPAY_KEY_ID`, `AI_SERVICE_TOKEN`, `MONGO_ROOT_USERNAME`, `MONGO_ROOT_PASSWORD`, `MONGO_DB`, `DOCKER_GID` |
| `client/.env`     | `VITE_API_URL`, the six `VITE_FIREBASE_*` values, `VITE_RAZORPAY_KEY_ID`                                                                                                                                                                                                                                                                                     |
| `server/.env`     | `PORT`, `NODE_ENV`, `MONGODB_URL`, `JWT_SECRET`, `FIREBASE_PROJECT_ID`, `AI_SERVICE_URL`, `AI_SERVICE_TOKEN`, `AI_SERVICE_TIMEOUT_MS`, `CODE_RUNNER_WORKSPACE`, `CODE_RUNNER_DOCKER_VOLUME`, `CLIENT_ORIGIN`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`                                                                                                       |
| `ai-service/.env` | `HOST`, `PORT`, `OPENROUTER_API_KEY`, `OPENROUTER_BASE_URL`, `AI_SERVICE_TOKEN`, `AI_REQUEST_TIMEOUT_SECONDS`, `AI_MAX_RETRIES`, `AI_RETRY_BACKOFF_SECONDS`                                                                                                                                                                                                  |

The AI service token must match between Node and Python. Keep JWT, database, OpenRouter, and Razorpay secrets server-side. Firebase web settings and the Razorpay key ID are browser-visible configuration values, not secret keys. Never commit populated `.env` files.

## Run with Docker Compose

1. Copy root `.env.example` to `.env`; set the required Firebase values, `AI_SERVICE_TOKEN`, and a strong `MONGO_ROOT_PASSWORD`. Set `DOCKER_GID` to the host Docker group ID on Linux if needed.
2. Copy `server/.env.example` to `server/.env` and `ai-service/.env.example` to `ai-service/.env`. Set `JWT_SECRET`, Firebase project ID, Razorpay values if used, and `OPENROUTER_API_KEY`. Compose supplies service URLs, shared token, and Mongo URL.
3. Start the stack:

   ```bash
   docker compose up --build
   ```

4. Open `http://localhost:8080`. The API is available at `http://localhost:6000`.

Compose mounts the host Docker socket into the API container so it can create Quick Run containers. Access to that socket is effectively privileged access to the Docker host. Use this setup only on a trusted development machine; production deployments should put code execution behind a separately isolated runner service/host and a narrowly scoped interface.

## Run manually

```bash
npm install
cp client/.env.example client/.env
cp server/.env.example server/.env
cp ai-service/.env.example ai-service/.env
npm run setup
```

Fill in the environment files as described above, then run `npm run dev`. The development processes serve the client on Vite's default port, the API on port `6000`, and the Python service on port `8001`. Configure `CLIENT_ORIGIN` to the actual Vite origin. Quick Run requires a local Docker Engine; without it, other interview functions still run but Quick Run reports unavailable.

## Commands

| Command          | Action                                                                                 |
| ---------------- | -------------------------------------------------------------------------------------- |
| `npm run setup`  | Install client/server packages and create Python virtual environment with dependencies |
| `npm run dev`    | Start client, Node API, and Python service                                             |
| `npm run build`  | Build client and lint API                                                              |
| `npm test`       | Run Node API and Python unit tests                                                     |
| `npm run lint`   | Run client/server ESLint and Python Ruff                                               |
| `npm run format` | Format JavaScript, JSON, Markdown, YAML, and Python files                              |

Python virtual environment setup in the Makefile uses `python3.11`; adjust that command if your Python 3.11 executable has another name.

## Project structure

```text
.
├── ai-service/             # FastAPI OpenRouter adapter and Python tests
├── client/
│   ├── src/
│   │   ├── components/     # Interview, editor, report, and shared UI
│   │   ├── context/        # Theme state
│   │   ├── pages/          # Setup, auth, history, pricing, reports
│   │   ├── redux/          # Client state
│   │   └── utils/          # Firebase, API config, code templates, proctoring
│   └── nginx.conf          # Production static client server
├── server/
│   ├── config/             # Database and token setup
│   ├── controllers/        # HTTP handlers
│   ├── middlewares/        # Auth, limits, uploads
│   ├── models/             # MongoDB schemas
│   ├── routes/             # API routes
│   ├── services/           # AI adapter, adaptive logic, feedback, runner
│   └── tests/              # Node tests
├── .github/workflows/ci.yml
├── docker-compose.yml
├── Makefile
└── README.md
```

## Known limitations and future work

- Camera alerts estimate head pose, not eye direction; model download, camera permission, device position, lighting, and browser support affect detection. Proctoring events are sent by the client and are not tamper-proof.
- The browser speech APIs vary across browsers and may require explicit user permission.
- AI-generated questions and scores can be inconsistent. Candidate answers, code, and resume text submitted to AI features are sent to the configured OpenRouter provider; review that provider's data handling before using sensitive information.
- Rate limits are in-memory per Node process and reset on restart; they are not shared across replicas.
- Quick Run depends on Docker and the Compose API has access to the Docker socket. Isolate this capability before public deployment.
- The Python service currently proxies OpenRouter chat completions; it is not a model-training service.
- Adaptive thresholds are fixed rules and have not been validated against interview outcomes. Measure response latency, provider failure rate, adaptation behavior, and question quality before making performance claims.
- Payment flows require live Razorpay configuration and end-to-end verification in the target deployment.
- There is no deployed demo URL or captured demo media yet.

Potential follow-up work: deploy an isolated runner, add distributed rate limiting, add integration tests using disposable MongoDB and provider mocks, and measure AI latency and scoring consistency.

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE).
