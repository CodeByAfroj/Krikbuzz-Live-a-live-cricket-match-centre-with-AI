import { useEffect, useRef, useState } from "react";
import { getChatMessages, getLeaderboard, getLiveOverview } from "../api/live.api";

function getWsUrl(matchId, since) {
    const apiBase = import.meta.env.VITE_BASE_URL || "http://localhost:5000/api";
    const baseHttp = import.meta.env.VITE_SOCKET_URL || apiBase.replace(/\/api\/?$/, "");
    const wsBase = baseHttp.replace(/^http/i, "ws");
    return `${wsBase}/ws?matchId=${encodeURIComponent(matchId)}&since=${since}`;
}

export default function useLiveMatchWs(matchId) {
    const [status, setStatus] = useState("connecting");
    const [error, setError] = useState("");
    const [match, setMatch] = useState(null);
    const [stats, setStats] = useState(null);
    const [balls, setBalls] = useState([]);
    const [chatMessages, setChatMessages] = useState([]);
    const [leaderboard, setLeaderboard] = useState([]);
    const [inningsSummary, setInningsSummary] = useState(null);

    const lastSeqRef = useRef(0);
    const reconnectTimerRef = useRef(null);
    const wsRef = useRef(null);

    useEffect(() => {
        let cancelled = false;

        async function bootstrap() {
            setStatus("connecting");
            setError("");
            try {
                const [overview, chat, board] = await Promise.all([
                    getLiveOverview(matchId),
                    getChatMessages(matchId),
                    getLeaderboard(matchId),
                ]);
                if (cancelled) return;
                setMatch(overview.match || null);
                setStats(overview.stats || null);
                setBalls(overview.recentBalls || []);
                lastSeqRef.current = overview.lastSeq || 0;
                setChatMessages(chat);
                setLeaderboard(board);
            } catch (err) {
                if (!cancelled) {
                    setError(err.response?.data?.message || "Failed to load live match data");
                }
            }
        }

        function connectWs(attempt = 0) {
            if (cancelled) return;
            const url = getWsUrl(matchId, lastSeqRef.current);
            const ws = new WebSocket(url);
            wsRef.current = ws;

            ws.onopen = () => {
                if (!cancelled) {
                    setStatus("live");
                    setError("");
                }
            };

            ws.onmessage = (event) => {
                if (cancelled) return;
                try {
                    const payload = JSON.parse(event.data);
                    if (payload.type === "ball") {
                        if (payload.seq > lastSeqRef.current) {
                            lastSeqRef.current = payload.seq;
                        }
                        setBalls((prev) => {
                            if (prev.some((b) => b.seq === payload.seq)) return prev;
                            return [...prev, payload].slice(-60);
                        });
                        if (payload.scoreSnapshot) {
                            setStats((prev) => ({
                                ...(prev || {}),
                                ...payload.scoreSnapshot,
                                innings: payload.innings,
                                currentOver: payload.scoreSnapshot.legalBalls != null
                                    ? Math.floor(payload.scoreSnapshot.legalBalls / 6) + 1
                                    : (prev?.currentOver || 1),
                            }));
                        }
                    } else if (payload.type === "commentary_update") {
                        setBalls((prev) =>
                            prev.map((b) =>
                                b.seq === payload.seq ? { ...b, commentary: payload.commentary } : b
                            )
                        );
                    } else if (payload.type === "chat" && payload.message) {
                        setChatMessages((prev) => {
                            if (prev.some((m) => m._id === payload.message._id)) return prev;
                            return [...prev, payload.message].slice(-60);
                        });
                    } else if (payload.type === "leaderboard" && Array.isArray(payload.leaderboard)) {
                        setLeaderboard(payload.leaderboard);
                    } else if (payload.type === "innings_summary") {
                        setInningsSummary(payload.highlights || null);
                    }
                } catch {
                    // Ignore malformed WS frames
                }
            };

            ws.onclose = () => {
                if (cancelled) return;
                setStatus("reconnecting");
                const delay = Math.min(4000, 500 * Math.pow(1.5, attempt));
                reconnectTimerRef.current = setTimeout(() => {
                    connectWs(attempt + 1);
                }, delay);
            };

            ws.onerror = () => {
                ws.close();
            };
        }

        bootstrap().then(() => {
            if (!cancelled) {
                connectWs(0);
            }
        });

        return () => {
            cancelled = true;
            if (reconnectTimerRef.current) {
                clearTimeout(reconnectTimerRef.current);
            }
            if (wsRef.current) {
                wsRef.current.close();
            }
        };
    }, [matchId]);

    return {
        status,
        error,
        match,
        stats,
        balls,
        chatMessages,
        leaderboard,
        inningsSummary,
        setLeaderboard,
        setChatMessages,
    };
}

