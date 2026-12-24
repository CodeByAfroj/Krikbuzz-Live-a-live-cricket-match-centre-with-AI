<p align="center">
  <img src="./client/src/assets/images/logo.png" alt="Krikbuzz Live Logo" width="240" />
</p>

<h1 align="center">Krikbuzz Live</h1>

<p align="center">
  A real-time cricket match centre with AI commentary, over predictions, moderated fan chat, and grounded match Q&amp;A.
</p>

<p align="center">
  <a href="https://krikbuzz-indol.vercel.app"><strong>Live App (Vercel)</strong></a> •
  <a href="https://krikbuzz-live-a-live-cricket-match-aw2j.onrender.com/api/health"><strong>API Health (Render)</strong></a> •
  <a href="#demo-credentials"><strong>Demo Credentials</strong></a>
</p>

---

> **Note for Judges:** The backend is hosted on **Render's free tier** and may take a few seconds to wake up on the first request. Use the [Demo Credentials](#demo-credentials) on `/login` or open `/matches/demo` for the always-live match.

---

## Screenshots

### Home Screen
![Home Screen](./client/src/assets/images/homescreen.png)

### Login Screen
![Login Screen](./client/src/assets/images/login-screen.png)

### Live Demo Match Centre
![Live Demo](./client/src/assets/images/live-demo.png)

---

## Features

- **Real-Time Live Feed (`/matches/demo` & `/ws`)**: Sequenced ball-by-ball updates (`seq`) pushed under 1 second via native WebSockets, with automatic reconnect replay (`?since=<seq>`) so fans never miss a delivery.
- **Always-Live Demo Simulator**: Pushes a new delivery every **2.5 seconds** on the `demo` match, with accurate runs, wickets, legal-ball overs, CRR, target, and RRR.
- **Over Predictions & Leaderboard**: Predict `0-5`, `6-10`, or `11+` runs before an over starts (locked once started, 1 per fan per over, **10 pts** exact / **3 pts** adjacent).
- **Moderated Fan Chat**: Real-time match chat with a **5 messages / 10s** rate limit (`429`) and AI/profanity moderation (`422`).
- **AI Commentary & Ask the Match**: Non-blocking 1-line ball commentary, 3-highlight innings summary, and grounded Q&A (`POST /api/matches/:id/ask`) that never invents stats.
- **Role-Based Access**:
  - **Fan** — Watch live, predict overs, chat, and ask match questions.
  - **Scorer** — Dedicated Scorer Console (`/dashboard/matches` & `/dashboard/scoring/:matchId`).
  - **Admin** — Full dashboard for Series, Teams, Players, Matches, Users, and Live Simulation.

---

## Architecture

```mermaid
flowchart LR
    Client["React + Vite (Vercel)"] -->|REST + JWT| API["Express 5 API (Render)"]
    Client <-->|"/ws?matchId=demo&since=seq"| WSHub["WebSocket Hub (ws)"]
    API --> Mongo[("MongoDB Atlas")]
    Sim["Demo Simulator (2.5s)"] --> API
    API --> AI["AI Guardrails & Commentary"]
```

---

## API & WebSocket Contract

| Endpoint | Purpose |
| :--- | :--- |
| `GET /api/health` | `{ "status": "ok" }` |
| `POST /api/auth/signup` & `POST /api/auth/login` | Returns `{ "token": "...", "user": {...} }` |
| `GET /api/matches` | List matches (includes `demo`) |
| `GET /api/matches/:id/balls?since=<seq>` | Returns `{ "balls": [...] }` after `seq` |
| `WS /ws?matchId=<id>&since=<seq>` | Replays missed balls, then streams `{ "type": "ball", "seq": ... }` |
| `POST /api/matches/:id/predictions` | `{ innings, over, bucket }` (`0-5`, `6-10`, `11+`) |
| `GET /api/matches/:id/leaderboard` | Live prediction leaderboard |
| `POST /api/matches/:id/chat` | `{ text }` — rate limited & moderated |
| `POST /api/matches/:id/ask` | `{ question }` → `{ "answer": "..." }` |
| `POST /api/matches/:id/simulate` | Trigger simulated ball (**Admin only**) |

---

## Demo Credentials

| Role | Email | Password |
| :--- | :--- | :--- |
| **Fan** | `fan@krikbuzz.live` | `Fan@123` |
| **Scorer** | `scorer@krikbuzz.live` | `Scorer@123` |
| **Admin** | `admin@krikbuzz.live` | `Admin@123` |

---

## Quick Start

```bash
# 1. Backend
cd server && npm install && cp .env.example .env && npm run dev

# 2. Frontend
cd client && npm install && cp .env.example .env && npm run dev

# 3. Tests & Build
cd server && npm test
cd client && npm run build && npm run lint
```
