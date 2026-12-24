<p align="center">
  <img src="./client/src/assets/images/logo.png" alt="Krikbuzz Live Logo" width="240" />
</p>

<h1 align="center">Krikbuzz Live</h1>

<p align="center">
  A real-time cricket match centre with AI commentary, zero-loss WebSocket replay, over predictions, moderated fan chat, and grounded match Q&amp;A.
</p>

<p align="center">
  <a href="https://krikbuzz-indol.vercel.app"><strong>Live App (Vercel)</strong></a> •
  <a href="https://krikbuzz-live-a-live-cricket-match-aw2j.onrender.com/api/health"><strong>API Health (Render)</strong></a> •
  <a href="./ARCHITECTURE.md"><strong>Architecture</strong></a> •
  <a href="#test-logins"><strong>Test Logins</strong></a> •
  <a href="#api--websocket-contract"><strong>API Contract</strong></a>
</p>

---

> **Note for Judges (Render Free Tier):** The backend is hosted on Render's free tier and may take a few seconds to wake up on the first request. The live link works in an incognito window; use the [Test Logins](#test-logins) on `/login` or visit `/matches/demo` directly.

---

## Screenshots

| Home Screen | Login Screen | Live Demo Match Centre |
| :---: | :---: | :---: |
| ![Home Screen](./assets/homescreen.png) | ![Login Screen](./assets/login-screen.png) | ![Live Demo](./assets/live-demo.png) |

---

## Feature Status

| ID | Feature | Status | Notes |
| :--- | :--- | :---: | :--- |
| **M1** | Auth & Role-Based Access (`fan`, `SCORER`, `admin`) | Done | JWT Bearer (`{ token, user }`), role selection on Login/Signup, Google OAuth, server-enforced RBAC |
| **M2** | Sequenced Live Feed & Scorecard | Done | Increasing `seq` per ball, legal-ball-only overs, CRR, target, RRR, `GET /api/matches/:id/balls?since=<seq>` |
| **M3** | Realtime WebSocket `/ws` & Reconnect Replay | Done | Native `ws` at `/ws?matchId=<id>&since=<seq>`, ordered replay of missed balls before live frames |
| **M4** | Over Predictions & Live Leaderboard | Done | Buckets `0-5`, `6-10`, `11+`; locked on over start; 1 per fan/over; scored `10` exact / `3` adjacent |
| **M5** | Fan Chat, Rate Limit & Moderation | Done | Live WebSocket chat, `5 messages / 10s` limit (`429`), profanity/AI moderation (`422`) |
| **M6** | AI Commentary & Grounded "Ask the Match" | Done | Non-blocking 1-line commentary + data-grounded Q&A (`POST /api/matches/:id/ask`) with refusal guardrails |
| **M7** | Responsive Mobile UI & Accessibility | Done | Mobile-first Cricbuzz-style UI, loading/empty/error states, keyboard & `aria-live` support |
| **G1** | Multi-Instance Redis Pub/Sub | Planned | Documented in [ARCHITECTURE.md](./ARCHITECTURE.md) |
| **G2** | AI Innings Summary (3 Highlights) | Done | Emitted automatically via `innings_summary` event at innings end |
| **Bonus** | Push Notifications / Offline PWA / Voice Q&A | Planned | Future enhancement |

---

## API & WebSocket Contract

| Method / Protocol | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check → `{ "status": "ok" }` |
| `POST` | `/api/auth/signup` | Register user (`{ email, password, name, role? }`) → `{ "token", "user" }` |
| `POST` | `/api/auth/login` | Login user (`{ email, password, role? }`) → `{ "token", "user" }` |
| `GET` | `/api/matches` | List matches (includes always-live `demo` match) |
| `GET` | `/api/matches/:id/balls?since=<seq>` | Return `{ "balls": [...] }` for every ball after `seq` |
| `WS` | `/ws?matchId=<id>&since=<seq>` | Replay missed balls in order, then stream `{ "type": "ball", "seq": <int>, ... }` |
| `POST` | `/api/matches/:id/predictions` | Submit prediction (`{ innings, over, bucket }`) — auth required |
| `GET` | `/api/matches/:id/leaderboard` | Get live prediction leaderboard |
| `POST` | `/api/matches/:id/chat` | Send chat message (`{ text }`) — rate limited (`429`) & moderated (`422`) |
| `POST` | `/api/matches/:id/ask` | Ask the match (`{ question }`) → `{ "answer": "..." }` |
| `POST` | `/api/matches/:id/simulate` | Simulate next delivery (**Admin only**) |

---

## Test Logins

Default accounts are seeded automatically on server startup (and available via **Fill Demo Credentials** on `/login`):

| Role | Email | Password | Access |
| :--- | :--- | :--- | :--- |
| **Fan** | `fan@krikbuzz.live` | `Fan@123` | Live Match Centre, predictions, chat, *Ask the Match* |
| **Scorer** | `scorer@krikbuzz.live` | `Scorer@123` | Scorer Console (`/dashboard/matches`, `/dashboard/scoring/:matchId`) |
| **Admin** | `admin@krikbuzz.live` | `Admin@123` | Full Dashboard (Series, Teams, Players, Matches, Users, Simulate) |

---

## Setup & Environment

### Environment Examples
- **Backend**: [`server/.env.example`](./server/.env.example) (`PORT`, `NODE_ENV`, `FRONTEND_URL`, `MONGO_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `SMTP_*`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `GEMINI_API_KEY`)
- **Frontend**: [`client/.env.example`](./client/.env.example) (`VITE_BASE_URL`, `VITE_SOCKET_URL`, `VITE_GOOGLE_CLIENT_ID`)

### Local Run
```bash
# 1. Backend (http://localhost:8000)
cd server
npm install
cp .env.example .env
npm run dev

# 2. Frontend (http://localhost:5173)
cd client
npm install
cp .env.example .env
npm run dev
```

### Tests & Verification
```bash
# Server unit + HTTP/WebSocket contract tests
cd server && npm test

# Client production build + ESLint
cd client && npm run build && npm run lint
```

---

## AI Usage Log

- **In-App AI (`server/src/modules/live/ai.service.js`)**:
  - **Ball Commentary**: Uses delivery JSON (`over`, `ballInOver`, `batsman`, `bowler`, `runs`, `extraType`, `isWicket`, `scoreSnapshot`) to generate a 1-line description without blocking the WebSocket broadcast; refines asynchronously via Gemini 2.0 Flash when `GEMINI_API_KEY` is configured.
  - **Ask the Match**: Answers natural-language questions strictly from `LiveBall` aggregates (`battingLeaders`, `bowlingLeaders`, `scoreSnapshot`, `lastBall`) and refuses questions outside stored data.
  - **Chat Moderation**: Filters abusive/profane messages with deterministic pattern checks + optional Gemini moderation (HTTP `422`).
- **Development Assistance**:
  - Used AI coding assistance for migrating the client from Next.js to React + Vite, implementing the `/ws` replay hub, `LiveMatchCentre` UI, Render/Vercel deployment configs, and unit/contract tests (`server/tests/live.test.js`).
