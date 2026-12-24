<p align="center">
  <img src="./client/src/assets/images/1.png" alt="Krikbuzz Live" width="260" />
</p>

<h1 align="center">Krikbuzz Live — Real-Time Cricket Match Centre with AI</h1>

<p align="center">
  Sub-second WebSocket ball-by-ball scores, zero-loss reconnect replay, over predictions, AI-moderated fan chat, and grounded match Q&amp;A.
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
  <a href="#demo-credentials"><strong>Demo Credentials</strong></a> •
  <a href="#api--websocket-contract"><strong>API Contract</strong></a>
</p>

---

> **Note for Judges:** The backend is hosted on **Render's free tier** and may take a few seconds to wake up on the first request. Use the [Demo Credentials](#demo-credentials) on `/login` or open `/matches/demo` for the always-live simulated T20 match.

---

## Screenshots

| Home Screen | Login Screen | Live Match Centre |
| :---: | :---: | :---: |
| ![Home Screen](./client/src/assets/images/homescreen.png) | ![Login Screen](./client/src/assets/images/login-screen.png) | ![Live Demo](./client/src/assets/images/live-demo.png) |

---

## Core Highlights

- **Sub-Second Live Feed & Replay (`/ws`)**: Every delivery is persisted with an increasing integer `seq` and fanned out over native WebSockets (`/ws?matchId=<id>&since=<seq>`). Reconnecting clients send their last `seq` and receive every missed ball in order before live deliveries resume.
- **Always-Live Demo Simulator**: Automatically pushes a ball every **2.5 seconds** on the `demo` match, looping continuously with legal-ball-only overs, CRR, target, and RRR.
- **Over Predictions & Leaderboard**: Fans predict the runs bucket (`0-5`, `6-10`, `11+`) before an over starts. Predictions lock at over start, allow 1 per fan per over, and auto-score on the 6th legal ball (**10 pts** exact, **3 pts** adjacent).
- **AI-Moderated Fan Chat**: Real-time chat per match with a **5 messages / 10s** rate limit (`429`) and profanity/AI moderation (`422`).
- **Grounded AI Commentary & Q&A**: Non-blocking 1-line commentary per ball, 3-highlight innings summary, and *Ask the Match* (`POST /api/matches/:id/ask`) that answers strictly from stored delivery data and refuses unanswerable questions.
- **Role-Based Access**:
  - **Fan (`fan`)** — Live Match Centre, over predictions, leaderboard, fan chat, *Ask the Match*.
  - **Scorer (`SCORER`)** — Dedicated Scorer Console (`/dashboard/matches` & `/dashboard/scoring/:matchId`).
  - **Admin (`admin`)** — Full CRUD dashboard (Series, Teams, Players, Matches, Users) and match simulation.

---

## Architecture

```mermaid
flowchart LR
    Client["React 19 + Vite\n(Vercel)"] -->|REST + JWT Bearer| API["Express 5 API\n(Render)"]
    Client <-->|"/ws?matchId=demo&since=seq"| WSHub["Native WebSocket Hub\n(ws)"]
    API --> Mongo[("MongoDB Atlas\nLiveBall · Prediction · Chat · User")]
    Sim["Demo Simulator\n(every 2.5s)"] --> API
    API --> AI["Grounded AI Service\n(Commentary · Q&A · Moderation)"]
```

---

## How Key Guarantees Work

| Question | Implementation |
| :--- | :--- |
| **How does a reconnecting fan get missed balls?** | Client tracks `lastSeqRef`. On reconnect, `/ws?matchId=<id>&since=<seq>` queries `LiveBall` for `seq > since` sorted ascending, streams missed balls first, buffers any concurrent live balls during replay, and flushes without gaps or duplicates. |
| **How do we stop AI from inventing stats?** | `askMatchQuestion` builds a strict JSON context from `LiveBall` aggregates (`runs`, `wickets`, `overs`, `battingLeaders`, `bowlingLeaders`, `lastBall`). Both the Gemini prompt and deterministic fallback refuse any question not backed by stored fields. |
| **What breaks first at 100k concurrent fans?** | Single-node WebSocket fan-out (file descriptors, event-loop JSON serialization) and MongoDB read spikes on reconnect storms. **Fix:** horizontal WebSocket nodes with **Redis Pub/Sub**, a **Redis** recent-ball cache for replay, and single-pass JSON serialization per tick. |

---

## API & WebSocket Contract

| Method | Endpoint | Behavior |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Returns `{ "status": "ok" }` |
| `POST` | `/api/auth/signup` | Creates account → `{ "token", "user" }` |
| `POST` | `/api/auth/login` | Authenticates user → `{ "token", "user" }` |
| `GET` | `/api/matches` | Lists all matches (includes `demo`) |
| `GET` | `/api/matches/:id/balls?since=<seq>` | Returns `{ "balls": [...] }` after `seq` |
| `WS` | `/ws?matchId=<id>&since=<seq>` | Replays missed balls, then streams `{ "type": "ball", "seq", ... }` |
| `POST` | `/api/matches/:id/predictions` | `{ innings, over, bucket }` (`0-5`, `6-10`, `11+`) |
| `GET` | `/api/matches/:id/leaderboard` | Live prediction standings |
| `POST` | `/api/matches/:id/chat` | `{ text }` — rate limited (`429`) & moderated (`422`) |
| `POST` | `/api/matches/:id/ask` | `{ question }` → `{ "answer": "..." }` |
| `POST` | `/api/matches/:id/simulate` | Simulates next delivery (**Admin only**) |

---

## Demo Credentials

| Role | Email | Password |
| :--- | :--- | :--- |
| **Fan** | `fan@krikbuzz.live` | `Fan@123` |
| **Scorer** | `scorer@krikbuzz.live` | `Scorer@123` |
| **Admin** | `admin@krikbuzz.live` | `Admin@123` |

---

## Local Setup & Tests

```bash
# Backend (http://localhost:8000)
cd server && npm install && cp .env.example .env && npm run dev

# Frontend (http://localhost:5173)
cd client && npm install && cp .env.example .env && npm run dev

# Run tests & quality checks
cd server && npm test
cd client && npm run build && npm run lint
```
