# Architecture — Krikbuzz Live

## System Flowchart

```mermaid
flowchart LR
    Client["React 19 + Vite (Vercel)"] -->|REST + JWT Bearer| API["Express 5 API (Render)"]
    Client <-->|"/ws?matchId=demo&since=seq"| WSHub["WebSocket Hub (ws)"]
    Sim["Demo Simulator (2.5s)"] --> API
    API --> AI["AI Service (Commentary · Q&A · Moderation)"]
    API --> Mongo[("MongoDB Atlas")]
    WSHub -->|"Replay seq > since"| Mongo
```

---

## Data Model

| Collection | Purpose & Key Fields | Indexes |
| :--- | :--- | :--- |
| **`users`** | Accounts with `name`, `email`, `password` (bcrypt), `role` (`fan`, `SCORER`, `admin`), `provider`, `googleId` | Unique `email` |
| **`sessions`** | Refresh tokens + active session `role` (preserves role across `/api/auth/me` & `/refresh`) | TTL on `expiresAt` (7d) |
| **`liveballs`** | Sequenced deliveries (`matchId`, `seq`, `innings`, `over`, `ballInOver`, `legalBall`, `runs`, `extraType`, `isWicket`, `commentary`, `scoreSnapshot`) | Unique `{ matchId, seq }` |
| **`predictions`** | Over run-bucket picks (`0-5`, `6-10`, `11+`), `points`, `scored` | Unique `{ matchId, userId, innings, over }` |
| **`chatmessages`** | Match chat messages (`matchId`, `userId`, `userName`, `text`) | `{ matchId, createdAt: -1 }` |

---

## Trade-Offs & 100k Scaling

- **Native `ws` vs. Socket.IO**: Native `ws` on `/ws` gives minimal per-socket overhead and deterministic `since=<seq>` replay; Socket.IO is kept only for the legacy manual scoring screen.
- **Single-Instance State vs. Redis**: In-memory `ws` rooms and the `5 msg / 10s` chat rate-limit map keep Render free-tier deployment simple with zero extra services, at the cost of single-node scope.
- **AI Guardrails**: Ball commentary is generated deterministically first so AI latency never blocks the `< 1s` live feed (with optional async Gemini refinement), and *Ask the Match* only answers from stored `LiveBall` aggregates.
- **What breaks first at 100,000 fans**: Single-node WebSocket file descriptors, event-loop JSON serialization, and MongoDB read spikes on reconnect storms. **Fix:** scale stateless WebSocket nodes behind a load balancer using **Redis Pub/Sub** for fan-out and a **Redis** recent-ball cache for `since=<seq>` replay.
