<p align="center">
  <img src="./client/src/assets/images/logo.png" alt="Krikbuzz Live Logo" width="280" />
</p>

<h1 align="center">Krikbuzz Live: A Live Cricket Match Centre with AI</h1>

<p align="center">
  Real-time cricket scores, ball-by-ball WebSocket replay, over predictions, AI-moderated fan chat, and grounded match Q&amp;A.
</p>

<p align="center">
  <a href="https://krikbuzz-indol.vercel.app"><strong>Live Frontend (Vercel)</strong></a> •
  <a href="https://krikbuzz-live-a-live-cricket-match-aw2j.onrender.com/api/health"><strong>Backend Health (Render)</strong></a> •
  <a href="#api--websocket-contract"><strong>API &amp; WS Contract</strong></a> •
  <a href="#architecture"><strong>Architecture</strong></a> •
  <a href="#demo-credentials"><strong>Demo Credentials</strong></a>
</p>

---

> **Note for Judges:** The backend is hosted on **Render's free tier** and may take a few seconds to wake up on the first request. Use the [Demo Credentials](#demo-credentials) on `/login` or open `/matches/demo` for the always-live simulated T20 match.

---

## Overview

**Krikbuzz Live** is a full-stack, mobile-first real-time cricket match centre and tournament management platform. Built for high-concurrency match moments, it delivers ball-by-ball updates in under a second over native WebSockets, replays missed deliveries seamlessly after network drops, gamifies every over with predictions and a live leaderboard, moderates fan chat in real time, and answers natural-language match questions strictly from stored delivery data.

---

## Key Features

### Real-Time Live Match Centre (`/matches/demo`)
- **Sub-Second WebSocket Fan-Out (`/ws`)**: Broadcasts every delivery as `{ "type": "ball", "seq": <int>, ... }` to all connected fans immediately after persistence.
- **Zero-Loss Reconnect Replay**: Reconnecting clients send `?matchId=<id>&since=<lastSeq>`. The server queries MongoDB (`seq > since`), replays missed deliveries in strict `seq` order, buffers any concurrent live balls during replay, and transitions cleanly to live frames.
- **Accurate Scorecard**: Tracks runs, wickets, **legal-ball-only** overs (`WIDE` and `NO_BALL` add runs without advancing legal balls), Current Run Rate (CRR), target, and Required Run Rate (RRR).
- **Always-Live Demo Simulator**: Automatically pushes a delivery every **2.5 seconds** on the `demo` match, looping continuously across innings. Admins can also trigger deliveries via `POST /api/matches/:id/simulate`.

### Fan Engagement & Gamification
- **Over Predictions & Live Leaderboard**:
  - Fans predict the next over's runs bucket (`0-5`, `6-10`, or `11+`).
  - **Locked** as soon as the over starts; **one prediction per fan per over** (enforced by a unique compound index).
  - Automatically scored when the 6th legal ball of the over completes: **10 pts** for an exact match, **3 pts** for an adjacent bucket, **0 pts** otherwise.
- **Real-Time Fan Chat**:
  - Broadcast live over WebSocket per match.
  - **Sliding-Window Rate Limit**: Max **5 messages per 10 seconds** per user (HTTP `429`).
  - **AI & Profanity Moderation**: Blocks abusive messages before persistence/broadcast (HTTP `422`).

### AI Features with Strict Guardrails
- **Non-Blocking Ball Commentary**: Generates a vivid 1-line commentary for every delivery from ball data only, never delaying the WebSocket broadcast (optional async refinement via `GEMINI_API_KEY`).
- **Ask the Match (`POST /api/matches/:id/ask`)**: Answers questions like *"Who is the top scorer?"* or *"What is the current score?"* strictly from stored match/ball statistics—never inventing numbers and refusing questions the stored data cannot answer.
- **AI Innings Summary**: Broadcasts 3 data-grounded highlights automatically when an innings concludes.

### Role-Based Access Control & Management
- **3 Clear Roles**:
  - **Fan (`fan`)**: Watch live matches, submit over predictions, climb the leaderboard, chat, and query *Ask the Match*.
  - **Scorer (`SCORER`)**: Dedicated **Scorer Console** (`/dashboard/matches` & `/dashboard/scoring/:matchId`) for live ball-by-ball scoring.
  - **Admin (`admin` / `ADMIN`)**: Full CRUD dashboard for Series, Teams, Players, Matches, Users, and Live Scoring/Simulation.
- **Authentication**: JWT Bearer auth (`{ token, user }`), HTTP-only refresh cookie rotation, **Login / Signup role selection**, and Google OAuth 2.0 (`/auth/callback`).

---

## Architecture

```mermaid
flowchart LR
    Client["React 19 + Vite Client\n(Vercel)"] -->|REST + JWT Bearer| API["Express 5 API\n(Render)"]
    Client <-->|"ws:// or wss:// /ws?matchId=demo&since=seq"| WSHub["Native WebSocket Hub\n(ws)"]
    Client <-->|"Socket.IO"| SIO["Manual Scoring Socket"]
    API --> Mongo[("MongoDB Atlas\nLiveBall, Prediction, Chat, User")]
    Sim["Demo Ball Simulator\n(every 2.5s)"] --> API
    API --> AI["AI Service\n(Grounded Q&A, Commentary, Moderation)"]
```

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, React Router v7, Redux Toolkit, TanStack React Query, Axios, Recharts, Lucide Icons |
| **Backend** | Node.js (ESM), Express 5, Mongoose 9, native `ws`, Socket.IO, Zod, express-validator, Pino |
| **Database** | MongoDB Atlas |
| **AI / LLM** | Grounded deterministic engine + optional Gemini 2.0 Flash (`GEMINI_API_KEY`) |
| **Hosting** | Frontend on **Vercel** (`client/vercel.json`), Backend on **Render** (`render.yaml`) |

---

## API & WebSocket Contract

| Method / Protocol | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check → `{ "status": "ok" }` |
| `POST` | `/api/auth/signup` | Register user (`{ name, email, password, role? }`) → `{ token, user }` |
| `POST` | `/api/auth/login` | Login user (`{ email, password, role? }`) → `{ token, user }` |
| `GET` | `/api/matches` | List all matches (includes always-live `demo` match) |
| `GET` | `/api/matches/:id/balls?since=<seq>` | Fetch all sequenced deliveries after `seq` |
| `WS` | `/ws?matchId=<id>&since=<seq>` | Replay missed balls (`seq > since`) in order, then stream live `{ type: "ball", seq, ... }` |
| `POST` | `/api/matches/:id/predictions` | Submit over prediction (`{ innings, over, bucket }`) — auth required |
| `GET` | `/api/matches/:id/leaderboard` | Get live prediction leaderboard for a match |
| `POST` | `/api/matches/:id/chat` | Send chat message (`{ text }`) — rate limited (5/10s) & moderated (`422`) |
| `POST` | `/api/matches/:id/ask` | Grounded AI match Q&A (`{ question }`) → `{ answer }` |
| `POST` | `/api/matches/:id/simulate` | Trigger a simulated delivery (**Admin only**) |

---

## Demo Credentials

Seeded automatically on server startup:

| Role | Email | Password |
| :--- | :--- | :--- |
| **Fan** | `fan@krikbuzz.live` | `Fan@123` |
| **Scorer** | `scorer@krikbuzz.live` | `Scorer@123` |
| **Admin** | `admin@krikbuzz.live` | `Admin@123` |

*(You can also click **Fill Demo Credentials** directly on `/login`.)*

---

## Local Setup

### 1. Backend (`server/`)
```bash
cd server
npm install
cp .env.example .env   # Fill in MONGO_URI, JWT secrets, etc.
npm run dev            # Starts Express + /ws + demo simulator on PORT (default 8000)
```

### 2. Frontend (`client/`)
```bash
cd client
npm install
cp .env.example .env   # Set VITE_BASE_URL=http://localhost:8000/api & VITE_SOCKET_URL=http://localhost:8000
npm run dev            # Starts Vite dev server on http://localhost:5173
```

---

## Testing & Quality Checks

```bash
# Backend unit + HTTP/WebSocket contract tests
cd server && npm test

# Frontend production build + ESLint
cd client && npm run build && npm run lint
```

---

## Scaling Notes (100,000+ Concurrent Fans)

- **What breaks first**: A single Node.js process holding 100k open WebSocket connections hits OS file-descriptor limits, event-loop saturation during JSON serialization/broadcast, and MongoDB connection/read pressure on reconnect storms.
- **How to scale**:
  1. Run multiple stateless WebSocket/API instances behind a load balancer using **Redis Pub/Sub** to fan out balls across instances.
  2. Cache recent balls (`seq` window) in **Redis** so reconnect replays don't hit MongoDB.
  3. Pre-serialize each ball JSON frame once per match tick before writing to sockets.

---

## Screenshots

> Add your captured screenshots (`homescreen.png`, `login-screen.png`, `live-demo.png`) to `./assets/` to display them here:
>
> - **Home Screen**: `./assets/homescreen.png`
> - **Login Screen**: `./assets/login-screen.png`
> - **Live Match Centre**: `./assets/live-demo.png`
