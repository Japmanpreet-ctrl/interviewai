# InterVue / InterviewAI repository audit

**Snapshot audited:** `Japmanpreet-ctrl/interviewai`, `main` at `74f65bc` (2026-12-13). This audit is based on the tracked files and the nine commits visible in the repository history at audit time. No application files were changed for this audit; this document is the Phase 1 deliverable.

## Executive summary

The repository contains a Vite/React browser client and an Express/Node API backed by MongoDB, with OpenRouter used for generated questions, answer scoring, resume extraction, and ATS-style feedback. Google sign-in is initiated with Firebase in the browser; Razorpay payment routes are also present. There is **no Python service, Python source, Python dependency manifest, or Python deployment configuration** in the repository.

Three resume claims are present with implementation caveats: a Monaco coding workspace, browser speech input/output, and structured LLM feedback/reporting. Camera attention checks exist but are a face-landmark head-orientation heuristic with browser/runtime fallbacks, not a robust gaze tracker. Adaptive difficulty based on prior answers is **not implemented**: the six-question difficulty sequence is assigned in advance by question index. The current root README lists several technologies and capabilities that do not match the source.

The highest-priority security issue is that code submitted to Quick Run is executed as a child process on the API host under the server's OS permissions; its five-second timeout is not a sandbox. Authentication also trusts a client-supplied name/email without verifying a Firebase credential, and interview read/write routes do not consistently verify record ownership.

## Actual stack and versions

Versions below are the resolved versions in the committed npm lockfiles. The package manifests use ranges; the repo does not declare a Node engine range. Audit environment: Node `v22.22.2`, npm `10.9.7`.

| Area | Actual technology | Resolved version / evidence |
|---|---|---|
| Client | React, React DOM | 19.2.4 (`client/package-lock.json`) |
| Client tooling | Vite, `@vitejs/plugin-react` | 7.3.1, 5.1.4 |
| Client styling | Tailwind CSS, `@tailwindcss/vite` | 4.1.18, 4.1.18 |
| Client state/routing | Redux Toolkit, React Redux, React Router DOM | 2.11.2, 9.2.0, 7.13.0 |
| Editor/proctoring | `@monaco-editor/react`, MediaPipe Tasks Vision | 4.7.0, 0.10.34 |
| Client network/auth | Axios, Firebase JS SDK | 1.13.5, 12.9.0 |
| Client reports/UI | jsPDF, jsPDF AutoTable, Recharts, react-circular-progressbar, Motion, react-icons | 4.2.0, 5.0.7, 3.7.0, 2.2.0, 12.34.1, 5.5.0 |
| Server runtime/API | Node.js, Express | Node engine is not pinned; Express 5.2.1 |
| Server/data/auth | Mongoose, jsonwebtoken, cookie-parser, cors, dotenv, Multer | 9.2.1, 9.0.3, 1.4.7, 2.8.6, 17.3.1, 2.0.2 |
| Server integrations | Axios, pdfjs-dist, Razorpay SDK | 1.13.5, 5.4.624, 2.9.6 |
| Server dev runner | nodemon | 3.1.11 |
| Python | None | No Python service or Python files found |

The server package also declares npm package `crypto` 1.0.1, while `payment.controller.js` imports it as `crypto`. The payment signature code can use Node's built-in `node:crypto`; the external package is unnecessary.

## Service communication and runtime flow

- The React app calls the Node API with Axios and `withCredentials: true`; the API defaults to port `6000`. The client defaults to `http://localhost:8002` unless `VITE_API_URL` is configured (`client/src/App.jsx`, `server/index.js`). This default mismatch means the default client URL does not match the server's default port.
- Express exposes `/api/auth`, `/api/user`, `/api/interview`, and `/api/payment` routes. MongoDB is accessed through Mongoose (`server/index.js`, `server/routes/`, `server/config/connectDb.js`).
- Node sends AI prompts to OpenRouter's chat completions endpoint with `OPENROUTER_API_KEY` (`server/services/openRouter.service.js`). Models are named in code, including `openai/gpt-4o-mini`; this is OpenRouter routing, not a direct OpenAI SDK integration.
- Browser Firebase Authentication opens Google sign-in, then sends only `{name, email}` to the API (`client/src/pages/Auth.jsx`, `client/src/utils/firebase.js`, `server/controllers/auth.controller.js`). The server does not verify a Firebase ID token.
- Resume PDFs are uploaded to the Node service, parsed with `pdfjs-dist`, and passed to OpenRouter. The browser accesses camera/microphone APIs and MediaPipe; those are not a separate backend service.
- The MediaPipe WASM bundle and face-landmark model are loaded from remote CDN/storage URLs using `@latest`/`latest` paths (`client/src/components/Step2Interview.jsx`), so those runtime assets are not pinned to the npm lockfile.
- Razorpay order creation and payment verification are handled by the Node API.

## Resume claim status

| Claim | Status | What the code actually supports |
|---|---|---|
| AI-powered interview platform with real-time coding environment | **Implemented, with limits** | AI-generated questions and per-answer scoring are wired through OpenRouter. Monaco provides a coding workspace. Quick Run executes JavaScript, Python, and C++ locally on the API host; Java is editor/review only. It is an interactive sequential session, not collaborative live coding. Evidence: `client/src/components/Step2Interview.jsx`, `client/src/components/CodeEditorPanel.jsx`, `server/controllers/interview.controller.js`, `server/services/openRouter.service.js`. |
| Voice-assisted interaction | **Implemented on supported browsers** | Browser Web Speech APIs provide speech synthesis for prompts/feedback and speech recognition that transcribes into the answer field. Recognition is browser-dependent and the UI notes Chrome support. Evidence: `client/src/components/Step2Interview.jsx`. |
| AI-generated structured feedback | **Implemented, with parsing limits** | OpenRouter evaluates submitted answer/code into confidence, communication, correctness, final score, and feedback; values are stored and shown in a report with PDF export. JSON is parsed, but returned fields/ranges are not comprehensively schema-validated. Evidence: `server/controllers/interview.controller.js`, `server/services/ats.service.js`, `server/models/interview.model.js`, `client/src/components/Step3Report.jsx`. |
| Camera-based proctoring detects looking away | **Partially implemented** | Camera frames are checked locally. MediaPipe face landmarks estimate head orientation from normalized nose/eye/face geometry; yaw threshold is `> 0.16`, pitch threshold is `> 0.2`, and the `looking_away` alert activates after `1800 ms`. The native FaceDetector fallback can count faces but cannot evaluate attention; blocked camera and tab visibility have separate alerts. This is an attention proxy, not direct eye-gaze measurement. Evidence: `client/src/utils/proctoring.js`, `client/src/components/Step2Interview.jsx`. |
| Adaptive questioning raises/lowers difficulty based on previous answers | **Missing** | Questions are generated as a complete set before answers are submitted. Difficulty is assigned by fixed index (`easy, easy, medium, medium, medium, hard`); the model's answer score does not alter later questions or difficulty. Time limits are adjusted using mode, question complexity, question type, and experience, which is not adaptive difficulty. Evidence: `server/controllers/interview.controller.js` (`TECHNICAL_DIFFICULTY_SEQUENCE`, `calculateTimePlan`, `generateQuestion`, `submitAnswer`). |
| Separated into React frontend, Node.js backend, and Python AI services | **Partially implemented** | React frontend and Node/Express backend exist. AI calls are made directly from Node through OpenRouter; no Python service exists in this snapshot. Evidence: `client/`, `server/`, absence of Python source/manifests. |

## Secrets and configuration exposure

- No `.env` file is tracked in the current tree. A scan of the nine visible commits found no conventional private API-key/private-key patterns. This is not a guarantee against every secret format or commits outside the fetched history.
- The code reads these environment variables: `VITE_API_URL`, `VITE_FIREBASE_APIKEY`, `VITE_RAZORPAY_KEY_ID`, `PORT`, `MONGODB_URL`, `JWT_SECRET`, `OPENROUTER_API_KEY`, `RAZORPAY_KEY_ID`, and `RAZORPAY_KEY_SECRET`.
- `client/src/utils/firebase.js` hardcodes Firebase project metadata (`authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`). These are client configuration identifiers, not private credentials by themselves. `VITE_RAZORPAY_KEY_ID` is a publishable identifier; keep `RAZORPAY_KEY_SECRET`, MongoDB credentials, JWT secret, and OpenRouter key server-side.
- `.gitignore` files exclude `.env` and `node_modules` in some scopes but do not comprehensively cover `.env.*`, Python caches/virtual environments, OS files, build output, and logs across the repo.
- Because no private secret was found in the inspected history, this audit does not identify a key that must be rotated. Recheck the repository's full history and deployment settings before relying on that conclusion.

## Dead code and dependency cleanup candidates

- `.merge-backup-20260402/` is a committed duplicate snapshot of old client/server files and is not referenced by the running app.
- `client/src/components/ThemeToggle.jsx` returns `null`, so all rendered theme-toggle controls are inert. `client/src/context/ThemeContext.jsx` is not wired into the app and its toggle is also a no-op.
- `three` is listed in `client/package.json` but no client source imports it. `crypto` is an unnecessary external dependency when Node's built-in `node:crypto` is used. `nodemon` is used only for development and belongs in devDependencies.
- The root README describes Next.js/TypeScript, Shadcn, Python, PostgreSQL/vector storage, Gemini/OpenAI SDK, and LangChain options that are not in the implementation. Treat these as inaccurate documentation rather than implemented features.

## Reliability and input/error handling gaps

- There is no centralized Express error handler. Controllers catch errors individually and often return internal exception text to clients. `connectDb()` logs a connection error but does not stop startup; `app.listen()` starts before the connection is confirmed.
- OpenRouter requests have no explicit timeout, retry, or backoff (`server/services/openRouter.service.js`). LLM JSON fields are parsed without strict schema/range validation, so malformed or out-of-range values can fail a request or be persisted.
- Input checks are inconsistent. Resume upload has a 5 MB limit but no MIME/type allowlist. Several endpoints accept IDs, indices, score-like values, lengths, and client-supplied arrays without comprehensive validation. Payment order `amount` and `credits` are accepted from the request body.
- The UI has some loading/error handling, but multiple failures only `console.log`; interview/report flows can leave the user without actionable feedback (for example, report loading can remain unresolved after a failed request). There is no common API error state/interceptor.
- The client defaults to API port 8002 while the server defaults to 6000. CORS currently allows localhost origins only, so a deployed client origin will be rejected without a code/config change.
- `client/src/components/AuthModel.jsx` imports `../pages/auth` while the tracked file is `Auth.jsx`; this case mismatch can break builds on case-sensitive filesystems.

## Security findings

| Area | Finding | Evidence |
|---|---|---|
| Authentication | `/api/auth/google` trusts the request's `name` and `email` and creates/finds an account without verifying a Firebase ID token. A caller can claim another email and receive a server JWT. | `client/src/pages/Auth.jsx`, `server/controllers/auth.controller.js`, `server/routes/auth.route.js` |
| Authorization / IDOR | Report lookup, answer submission, interview finish, and proctoring event persistence fetch interviews by ID without confirming `interview.userId === req.userId`. Another authenticated user can read or mutate a known interview ID. | `server/controllers/interview.controller.js`; protected routes in `server/routes/interview.route.js` |
| Code execution | `/quick-run` writes user-supplied source and starts Node/Python/C++ processes with the API process's OS permissions. The 5-second timeout/output cap does not isolate filesystem, network, process creation, memory, or CPU use; this is not a secure sandbox. | `server/controllers/interview.controller.js` (`runCodeInSandbox`, `quickRunCode`) |
| Cookies / auth handling | JWT cookie sets `secure: false`; production transport would not require HTTPS-only cookie delivery. Invalid/missing JWT responses use inconsistent status codes and can return internal error details. | `server/controllers/auth.controller.js`, `server/middlewares/isAuth.js` |
| CORS / CSRF | CORS allows any localhost/127.0.0.1 port with credentials and rejects non-local production origins. No CSRF token/origin validation beyond this CORS callback is present. | `server/index.js` |
| Rate limiting | No rate limiting is configured for login, LLM, upload, or code execution endpoints. | `server/index.js`, `server/routes/` |
| Validation / resource controls | No shared request schema validation; uploaded files are not type-filtered; JSON parser has no project-specific request-size limit; expensive AI and code execution can be repeatedly invoked. | `server/index.js`, `server/middlewares/multer.js`, `server/controllers/` |
| Payments | Order amount and credits are client-controlled. Verification checks the Razorpay signature but does not atomically prevent concurrent duplicate credit application. | `client/src/pages/Pricing.jsx`, `server/controllers/payment.controller.js` |
| Privacy | Resume text and candidate answers/code are sent to OpenRouter; this data flow and retention policy are not explained in the README/UI. | `server/controllers/interview.controller.js`, `server/services/ats.service.js`, `server/services/openRouter.service.js` |

## Repository hygiene / automation snapshot

- Tracked source includes `.merge-backup-20260402/` duplicate code.
- `client/` has an ESLint config and `lint` script; server has no lint config/script. No test files or test scripts were found.
- No GitHub Actions workflow, Dockerfile, Compose file, root package manifest, `.env.example`, Python service, or MIT `LICENSE` was found.
- `.gitignore` already covers `node_modules`, `.env`, some logs, `dist`, and OS/editor artifacts in places; coverage is duplicated/inconsistent and does not cover the requested Python/build/log patterns comprehensively.

## Post-remediation status (2026-12-13)

The sections above document the **pre-change baseline** at `74f65bc`; they are retained to show the evidence that motivated the work. The working branch now contains remediation changes. These final-state notes supersede baseline statuses where stated. They should be refreshed against the resulting commit before publishing this audit.

### Updated implementation status

| Resume claim | Final code status | Current evidence / limits |
|---|---|---|
| AI interview with real-time coding environment | Implemented with limits | Monaco and sequential interview flow remain in `client/src/components/Step2Interview.jsx` and `CodeEditorPanel.jsx`. `server/services/codeRunner.service.js` runs JavaScript, Python, and C++ through Docker; Java is editor-only. This is a single-candidate coding workspace, not collaborative coding. |
| Voice-assisted interaction | Implemented where browser APIs are supported | Speech synthesis and recognition/transcription remain in `client/src/components/Step2Interview.jsx`; runtime support and permissions vary by browser. |
| AI-generated structured feedback | Implemented with validation | `server/services/feedback.service.js` validates four 0–10 score fields and feedback text; `server/controllers/interview.controller.js` persists the scorecard; `client/src/components/Step3Report.jsx` displays it. The LLM remains the source of subjective scores. |
| Camera look-away detection | Partially implemented heuristic | `client/src/utils/proctoring.js` estimates head yaw/pitch using MediaPipe thresholds `0.16` / `0.2` and a sustained `1800 ms` interval. Browser fallback and client-reported events do not prove eye gaze or tamper-proof behavior. Server persistence/summary logic is separated into `server/services/proctoring.service.js`. |
| Adaptive difficulty from prior answer | Implemented as a bounded rule plus AI rewrite | `server/services/adaptiveDifficulty.js` lowers below 4/10, holds at 4–7, raises at 8+; `server/services/adaptiveQuestion.service.js` requests an adapted next question and recalculates its time plan. Failures retain the prepared question; initial set is still generated ahead of answers. |
| React, Node, and Python services | Implemented | React/Vite `client/`; Express/Mongoose `server/`; FastAPI/OpenRouter adapter `ai-service/app/main.py`. Node calls Python via authenticated HTTP; Python calls OpenRouter. MongoDB is accessed by Node. |

### Final stack and service configuration

- Node engine requirement is declared as `>=22.12.0` in root `package.json`; package versions are lockfile-resolved. Python runtime is 3.11+ (Makefile uses `python3.11`; Compose image uses Python 3.13).
- Python package versions are pinned in `ai-service/requirements.txt`; Ruff is pinned in `requirements-dev.txt`.
- Environment variables are enumerated in root, client, server, and AI service `.env.example` files. The consolidated list is in README's configuration table.
- `.github/workflows/ci.yml`, root `package.json`, `Makefile`, ESLint, Ruff, Prettier, test files, Dockerfiles, and `docker-compose.yml` are now present. The tracked `.merge-backup-20260402/` duplicate and the generated Vite template README were removed. `three` was removed as an unused direct client dependency, external npm `crypto` was removed in favor of Node built-in crypto, and `nodemon` moved to server devDependencies.

### Remaining risks and limitations

- Compose mounts `/var/run/docker.sock` into the Node API so Quick Run can launch containers. A process with this socket can generally control the Docker host; do not expose this configuration as a public service. The child runner containers use no network, read-only root, dropped capabilities, no-new-privileges, pids/memory/CPU limits, and a timeout, but the privileged host socket remains a material architectural risk.
- Express rate limits in `server/middlewares/rateLimit.js` are process-local in-memory counters; multiple replicas do not share them and restarts reset state.
- Proctoring events are calculated and submitted by the browser; a modified client can falsify them. The heuristic approximates head direction, not gaze.
- OpenRouter receives user answer/code and resume-derived content submitted to AI endpoints. Operators should disclose provider handling and avoid sensitive data without an appropriate policy.
- Payment credit application still relies on database update ordering across operations; review crash recovery/idempotency before production payment use.
- Browser speech APIs are not uniformly available. Quick Run requires a working Docker Engine; manual start without Docker still serves the rest of the app.
- Before the remediation commits, the private-secret pattern scan checked all nine baseline Git commits then reachable in the local clone for common OpenRouter/OpenAI/Razorpay/Firebase private-key patterns and PEM keys; none matched. This is not a general-purpose secret scanner and does not cover un-fetched refs, remote deployment settings, or every possible secret format. Firebase public web identifiers and placeholder `.env.example` values are not private credentials.

### Final verification and dependency scan

- `npm test`: passed 10 Node tests and 3 Python tests. Python `TestClient` emits a Starlette deprecation warning for the `httpx` integration.
- `npm run lint`: passed; client ESLint reports 7 React hook dependency warnings in `client/src/components/Step2Interview.jsx`. Server ESLint and Python Ruff pass.
- `npm run build`: passed with Vite's warning that the main JavaScript chunk exceeds 500 kB after minification.
- GitHub Actions run [49086354443](https://github.com/Japmanpreet-ctrl/interviewai/actions/runs/49086354443) passed install, lint, tests, and build. It reported the same hook warnings and a non-failing Node 20 action deprecation notice for the pinned `actions/*@v4/v5` steps.
- `docker compose config --quiet`: passed using placeholder example values. Docker image build/start and the live Quick Run path could not be exercised because this environment has no running Docker daemon.
- After applying non-forced `npm audit fix` updates within declared ranges, client production dependency audit reports 6 advisories (5 high, 1 moderate), mainly through Firebase's Firestore/grpc transitive chain and Monaco's DOMPurify dependency. npm says clearing the Firebase advisories requires upgrading Firebase to 13.5.0 (major); that upgrade was not taken. Server dependency audit reports 2 moderate development-only advisories through nodemon/minimatch; npm's suggested resolution is a major-version downgrade to nodemon 3.1.11, so it was not applied. These remaining advisories are not represented as resolved.
