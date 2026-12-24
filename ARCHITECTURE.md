# Architecture — Krikbuzz Live

## System Diagram

```mermaid
flowchart TB
    subgraph Client["Web Client (React 19 + Vite on Vercel)"]
        UI["LiveMatchCentre & Dashboard UI"]
        WSClient["useLiveMatchWs (Native WebSocket)"]
        HTTP["Axios REST Client (JWT Bearer)"]
    end

    subgraph Server["API & Realtime Hub (Node.js + Express 5 on Render)"]
        Auth["Auth & RBAC Middleware"]
        LiveAPI["Live Match API (Balls, Predictions, Chat, Ask)"]
        WSHub["WebSocket Hub (/ws?matchId=...&since=...)"]
        Sim["Demo Ball Simulator (every 2.5s)"]
        AI["AI Service (Commentary, Q&A, Moderation)"]
    end

    subgraph Data["Persistent Storage (MongoDB Atlas)"]
        Users[("users & sessions")]
        Balls[("liveballs (matchId + seq)")]
        Preds[("predictions (unique per fan/over)")]
        Chat[("chatmessages")]
    end

    UI --> HTTP --> Auth --> LiveAPI
    UI <--> WSClient <-->|"ws / wss"| WSHub
    Sim --> LiveAPI
    LiveAPI --> WSHub
    LiveAPI --> AI
    Auth --> Users
    LiveAPI --> Balls
    LiveAPI --> Preds
    LiveAPI --> Chat
    WSHub -->|"Replay seq > since"| Balls
```

---

## Data Model

| Collection | Key Fields | Indexes & Constraints |
| :--- | :--- | :--- |
| **`users`** | `name`, `email`, `password` (bcrypt), `role` (`fan`, `SCORER`, `admin`), `provider`, `googleId`, `isVerified` | Unique `email` |
| **`sessions`** | `userId`, `refreshToken`, `role`, `expiresAt` | TTL index on `expiresAt` (7 days); preserves active login role across `/api/auth/me` & `/api/auth/refresh` |
| **`liveballs`** | `matchId`, `seq`, `innings`, `over`, `ballInOver`, `legalBall`, `runs`, `batsmanRuns`, `extras`, `extraType`, `isWicket`, `wicketType`, `batsman`, `nonStriker`, `bowler`, `commentary`, `scoreSnapshot` | Unique compound index `{ matchId: 1, seq: 1 }` |
| **`predictions`** | `matchId`, `userId`, `userName`, `innings`, `over`, `bucket` (`0-5`, `6-10`, `11+`), `points`, `scored` | Unique compound index `{ matchId: 1, userId: 1, innings: 1, over: 1 }` |
| **`chatmessages`** | `matchId`, `userId`, `userName`, `text`, `createdAt` | Compound index `{ matchId: 1, createdAt: -1 }` |
| **`matches`, `series`, `teams`, `players`, `innings`, `deliveries`** | Full tournament CRUD and manual scorer state | Relational ObjectId references |

---

## Key Design Flows

1. **Reconnect Replay (`/ws?matchId=<id>&since=<seq>`)**:
   - The client tracks `lastSeqRef` for every received ball.
   - On reconnect, the server queries `LiveBall.find({ matchId, seq: { $gt: since } }).sort({ seq: 1 })`, sends all missed balls in order, buffers any concurrent live balls arriving during the query in `pendingLive`, and flushes them seamlessly without duplicates or gaps.
2. **Over Prediction Locking & Scoring**:
   - Predictions are accepted only if `LiveBall.exists({ matchId, innings, over })` is false (locked once the over begins).
   - When the 6th legal ball of an over is recorded, all pending predictions for `(matchId, innings, over)` are scored (`10` exact bucket, `3` adjacent bucket, `0` otherwise) and the updated leaderboard is broadcast over `/ws`.
3. **AI Guardrails**:
   - Ball commentary is generated synchronously from delivery data so AI latency never blocks the `< 1s` WebSocket fan-out (with optional async Gemini refinement).
   - *Ask the Match* (`POST /api/matches/:id/ask`) builds a strict JSON context from `LiveBall` aggregates and refuses any question not answerable from stored data.

---

## Trade-Offs & Scaling to 100,000 Fans

- **Native `ws` alongside Socket.IO**: Native `ws` on `/ws` satisfies the exact contract and keeps per-connection overhead minimal for high-concurrency fan broadcasts, while Socket.IO remains for the legacy admin scoring console.
- **In-Memory Rate Limiter & Room Map vs. Redis**: The current single-instance `Map` for `ws` rooms and the `5 msg / 10s` chat sliding window is simple and zero-dependency for Render free tier, but does not share state across multiple instances.
- **What breaks first at 100,000 concurrent fans**:
  1. Single-process WebSocket connection limits (OS file descriptors and memory).
  2. Event-loop CPU saturation from serializing/writing 100k frames per ball.
  3. MongoDB read spikes when thousands of mobile clients reconnect simultaneously.
- **Production Scaling Path**: Run stateless WebSocket gateway pods behind a load balancer, fan out balls across nodes with **Redis Pub/Sub**, cache the latest `N` balls in **Redis** for instant `since=<seq>` replay, and pre-serialize each ball JSON string once per tick.

