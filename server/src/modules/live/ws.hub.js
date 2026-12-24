import { WebSocketServer, WebSocket } from "ws";
import LiveBall from "../../shared/models/liveBall.model.js";
import logger from "../../shared/config/logger.config.js";

// Map<matchId, Set<{ ws, lastSentSeq, ready }>>
const rooms = new Map();
let wss = null;

function getRoom(matchId) {
    if (!rooms.has(matchId)) {
        rooms.set(matchId, new Set());
    }
    return rooms.get(matchId);
}

export function attachWebSocketHub(httpServer) {
    if (wss) return wss;

    wss = new WebSocketServer({ noServer: true });

    httpServer.on("upgrade", (request, socket, head) => {
        try {
            const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);
            if (url.pathname !== "/ws") {
                return;
            }

            wss.handleUpgrade(request, socket, head, (ws) => {
                wss.emit("connection", ws, request, url);
            });
        } catch {
            socket.destroy();
        }
    });

    wss.on("connection", async (ws, _request, url) => {
        const matchId = url.searchParams.get("matchId") || "demo";
        const sinceRaw = Number.parseInt(url.searchParams.get("since") || "0", 10);
        const since = Number.isFinite(sinceRaw) && sinceRaw >= 0 ? sinceRaw : 0;

        const clientState = {
            ws,
            lastSentSeq: since,
            ready: false,
            pendingLive: [],
        };

        const room = getRoom(matchId);
        room.add(clientState);

        try {
            const missedBalls = await LiveBall.find({
                matchId,
                seq: { $gt: since },
            })
                .sort({ seq: 1 })
                .lean();

            for (const ball of missedBalls) {
                if (ws.readyState !== WebSocket.OPEN) break;
                ws.send(JSON.stringify({ type: "ball", ...ball }));
                clientState.lastSentSeq = Math.max(clientState.lastSentSeq, ball.seq);
            }

            // Flush any live balls that arrived while replay query was running
            for (const liveMsg of clientState.pendingLive) {
                if (ws.readyState !== WebSocket.OPEN) break;
                if (liveMsg.seq > clientState.lastSentSeq) {
                    ws.send(JSON.stringify(liveMsg));
                    clientState.lastSentSeq = liveMsg.seq;
                }
            }
            clientState.pendingLive = [];
            clientState.ready = true;
        } catch (err) {
            logger.error({ err }, "WebSocket replay error");
            clientState.ready = true;
        }

        ws.on("close", () => {
            room.delete(clientState);
            if (room.size === 0) {
                rooms.delete(matchId);
            }
        });

        ws.on("error", () => {
            room.delete(clientState);
        });
    });

    return wss;
}

export function broadcastBall(matchId, ballPayload) {
    const room = rooms.get(matchId);
    if (!room || room.size === 0) return;

    const message = { type: "ball", ...ballPayload };
    const serialized = JSON.stringify(message);

    for (const client of room) {
        if (client.ws.readyState !== WebSocket.OPEN) continue;

        if (!client.ready) {
            client.pendingLive.push(message);
            continue;
        }

        if (ballPayload.seq === 1 && client.lastSentSeq > 1) {
            client.lastSentSeq = 0;
        }

        if (ballPayload.seq > client.lastSentSeq) {
            client.ws.send(serialized);
            client.lastSentSeq = ballPayload.seq;
        }
    }
}

export function broadcastEvent(matchId, eventPayload) {
    const room = rooms.get(matchId);
    if (!room || room.size === 0) return;

    const serialized = JSON.stringify(eventPayload);
    for (const client of room) {
        if (client.ws.readyState === WebSocket.OPEN) {
            client.ws.send(serialized);
        }
    }
}

