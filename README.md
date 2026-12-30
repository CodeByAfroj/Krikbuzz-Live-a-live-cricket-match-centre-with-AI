<p align="center">
  <img src="./client/src/assets/images/1.png" alt="Krikbuzz Live" width="260" />
</p>

<h1 align="center">Krikbuzz Live — Real-Time Cricket Match Centre with AI</h1>

<p align="center">
  <strong>Krikbuzz Live</strong> is a real-time cricket match centre built for live match traffic: fans get sub-second ball-by-ball updates over WebSockets with zero-loss reconnect replay, compete in over-by-over run predictions, chat in an AI-moderated room, and ask natural-language questions answered strictly from stored match data—while scorers and admins manage tournaments and live scoring from dedicated consoles.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/Node.js-Express_5-339933?style=flat-square&logo=node.js&logoColor=white" alt="Express 5" />
  <img src="https://img.shields.io/badge/MongoDB-Atlas-47A248?style=flat-square&logo=mongodb&logoColor=white" alt="MongoDB" />
  <img src="https://img.shields.io/badge/WebSocket-ws-009270?style=flat-square" alt="WebSocket" />
</p>

<p align="center">
  <a href="https://krikbuzz-indol.vercel.app"><strong>Live App (Vercel)</strong></a> •
  <a href="https://krikbuzz-live-a-live-cricket-match-aw2j.onrender.com/api/health"><strong>API Health (Render)</strong></a> •
  <a href="./ARCHITECTURE.md"><strong>Architecture</strong></a> •
  <a href="#test-logins"><strong>Test Logins</strong></a> •
  <a href="#api--websocket-contract"><strong>API Contract</strong></a>
</p>

---

> **Note for Judges:** The backend runs on **Render's free tier** and may take a few seconds to wake up on the first request. The live link works in an incognito window — use the [Test Logins](#test-logins) on `/login` or open `/matches/demo` for the always-live match.

---

## Screenshots

| Home Screen | Login Screen | Live Match Centre |
| :---: | :---: | :---: |
| ![Home Screen](./client/src/assets/images/homescreen.png) | ![Login Screen](./client/src/assets/images/login-screen.png) | ![Live Demo](./client/src/assets/images/live-demo.png) |

---

## Feature  Status 

- **M1 — Auth & Roles (`fan`, `SCORER`, `admin`)**: Done (JWT Bearer, role selection, Google OAuth, RBAC)
- **M2 — Sequenced Live Feed & Scorecard**: Done (increasing `seq`, legal-ball-only overs, CRR/RRR)
- **M3 — WebSocket `/ws` & Reconnect Replay**: Done (`/ws?matchId=<id>&since=<seq>` replays missed balls in order)
- **M4 — Over Predictions & Leaderboard**: Done (`0-5`, `6-10`, `11+`, locked on over start, 10/3 pts scoring)
- **M5 — Fan Chat, Rate Limit & Moderation**: Done (5 msg/10s limit `429`, AI/profanity moderation `422`)
- **M6 — AI Commentary & Ask the Match**: Done (non-blocking 1-line commentary + data-grounded Q&A)
- **M7 — Mobile-First UI & Accessibility**: Done (responsive layout, loading/empty/error states, `aria-live`)
- **G2 — AI Innings Summary (3 Highlights)**: Done (emitted at innings end)
- **G1 / Bonus — Redis Pub/Sub, Push, PWA, Voice**: Planned (scaling design in [ARCHITECTURE.md](./ARCHITECTURE.md))

---

## Architecture

```mermaid
flowchart LR
    Client["React 19 + Vite (Vercel)"] -->|REST + JWT| API["Express 5 API (Render)"]
    Client <-->|"/ws?matchId=demo&since=seq"| WSHub["WebSocket Hub (ws)"]
    API --> Mongo[("MongoDB Atlas")]
    Sim["Demo Simulator (2.5s)"] --> API
    API --> AI["Grounded AI Service"]
```

---

## API & WebSocket Contract

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | `{ "status": "ok" }` |
| `POST` | `/api/auth/signup` & `POST /api/auth/login` | `{ "token": "...", "user": {...} }` |
| `GET` | `/api/matches` | Lists matches (includes `demo`) |
| `GET` | `/api/matches/:id/balls?since=<seq>` | `{ "balls": [...] }` after `seq` |
| `WS` | `/ws?matchId=<id>&since=<seq>` | Replays missed balls, then streams `{ "type": "ball", "seq": ... }` |
| `POST` | `/api/matches/:id/predictions` | `{ innings, over, bucket }` (`0-5`, `6-10`, `11+`) |
| `GET` | `/api/matches/:id/leaderboard` | Live prediction leaderboard |
| `POST` | `/api/matches/:id/chat` | `{ text }` — rate limited (`429`) & moderated (`422`) |
| `POST` | `/api/matches/:id/ask` | `{ question }` → `{ "answer": "..." }` |
| `POST` | `/api/matches/:id/simulate` | Simulate next ball (**Admin only**) |

---

## Test Logins

| Role | Email | Password |
| :--- | :--- | :--- |
| **Fan** | `fan@krikbuzz.live` | `Fan@123` |
| **Scorer** | `scorer@krikbuzz.live` | `Scorer@123` |
| **Admin** | `admin@krikbuzz.live` | `Admin@123` |

---

## Setup & `.env.example`

- **Backend**: [`server/.env.example`](./server/.env.example) (`PORT`, `NODE_ENV`, `FRONTEND_URL`, `MONGO_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `SMTP_*`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `GEMINI_API_KEY`)
- **Frontend**: [`client/.env.example`](./client/.env.example) (`VITE_BASE_URL`, `VITE_SOCKET_URL`, `VITE_GOOGLE_CLIENT_ID`)

```bash
# Backend (http://localhost:8000)
cd server && npm install && cp .env.example .env && npm run dev

# Frontend (http://localhost:5173)
cd client && npm install && cp .env.example .env && npm run dev

# Tests & Build
cd server && npm test
cd client && npm run build && npm run lint
```

---

## AI Usage Log

- **In-App AI (`server/src/modules/live/ai.service.js`)**: Generates non-blocking 1-line ball commentary from delivery JSON, moderates fan chat (`422`), and answers *Ask the Match* strictly from stored `LiveBall` stats (refusing unanswerable questions).
- **Development**: Used AI coding assistance for migrating the client from Next.js to React + Vite, building the `/ws` replay hub, `LiveMatchCentre` UI, Render/Vercel configs, and contract tests (`server/tests/live.test.js`).
