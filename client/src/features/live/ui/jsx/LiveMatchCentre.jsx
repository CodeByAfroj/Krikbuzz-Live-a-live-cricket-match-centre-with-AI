import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { toast } from "react-toastify";
import Navbar from "@/components/layout/Navbar";
import useLiveMatchWs from "../../hooks/useLiveMatchWs";
import {
    askMatch,
    getMyPredictions,
    postChatMessage,
    simulateBall,
    submitPrediction,
} from "../../api/live.api";
import styles from "../css/LiveMatchCentre.module.css";

const BUCKETS = ["0-5", "6-10", "11+"];
const QUICK_QUESTIONS = [
    "Who is the top scorer?",
    "Who is the top bowler?",
    "What is the current score?",
    "What happened on the last ball?",
];

function getBallLabel(ball) {
    if (ball.isWicket) return "W";
    if (ball.extraType === "WIDE") return `${ball.runs}WD`;
    if (ball.extraType === "NO_BALL") return `${ball.runs}NB`;
    return String(ball.runs ?? 0);
}

function getBallClass(ball) {
    if (ball.isWicket) return `${styles.ballChip} ${styles.ballWicket}`;
    if (ball.batsmanRuns === 6) return `${styles.ballChip} ${styles.ballSix}`;
    if (ball.batsmanRuns === 4) return `${styles.ballChip} ${styles.ballFour}`;
    return styles.ballChip;
}

export default function LiveMatchCentre({ matchId = "demo" }) {
    const { isAuthenticated, user } = useSelector((state) => state.auth);
    const isAdmin = ["admin", "ADMIN", "SUPER_ADMIN"].includes(user?.role);

    const {
        status,
        error,
        match,
        stats,
        balls,
        chatMessages,
        leaderboard,
        inningsSummary,
    } = useLiveMatchWs(matchId);

    const [activeTab, setActiveTab] = useState("all");
    const [myPredictions, setMyPredictions] = useState([]);
    const [predicting, setPredicting] = useState(false);
    const [chatText, setChatText] = useState("");
    const [chatError, setChatError] = useState("");
    const [sendingChat, setSendingChat] = useState(false);
    const [question, setQuestion] = useState("");
    const [answer, setAnswer] = useState("");
    const [asking, setAsking] = useState(false);
    const [simulating, setSimulating] = useState(false);

    useEffect(() => {
        if (!isAuthenticated) return;
        let cancelled = false;
        getMyPredictions(matchId)
            .then((preds) => {
                if (!cancelled) setMyPredictions(preds);
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, [isAuthenticated, matchId]);

    const currentInnings = stats?.innings || 1;
    const currentOver = stats?.currentOver || 1;
    const nextOver = currentOver + 1;
    const visiblePredictions = isAuthenticated ? myPredictions : [];
    const currentOverPrediction = visiblePredictions.find(
        (p) => p.innings === currentInnings && p.over === nextOver
    );

    const handlePredict = async (bucket) => {
        if (!isAuthenticated) {
            toast.info("Please log in to submit over predictions");
            return;
        }
        setPredicting(true);
        try {
            const pred = await submitPrediction(matchId, {
                innings: currentInnings,
                over: nextOver,
                bucket,
            });
            setMyPredictions((prev) => [pred, ...prev]);
            toast.success(`Predicted ${bucket} runs for Over ${nextOver}`);
        } catch (err) {
            toast.error(err.response?.data?.message || "Could not submit prediction");
        } finally {
            setPredicting(false);
        }
    };

    const handleSendChat = async (e) => {
        e.preventDefault();
        if (!chatText.trim()) return;
        if (!isAuthenticated) {
            setChatError("Please log in to join fan chat.");
            return;
        }
        setSendingChat(true);
        setChatError("");
        try {
            await postChatMessage(matchId, chatText.trim());
            setChatText("");
        } catch (err) {
            const msg = err.response?.data?.message || "Failed to send message";
            setChatError(msg);
        } finally {
            setSendingChat(false);
        }
    };

    const handleAsk = async (qText) => {
        const query = (qText ?? question).trim();
        if (!query) return;
        setQuestion(query);
        setAsking(true);
        try {
            const res = await askMatch(matchId, query);
            setAnswer(res);
        } catch (err) {
            setAnswer(err.response?.data?.message || "Unable to query match data right now.");
        } finally {
            setAsking(false);
        }
    };

    const handleSimulate = async () => {
        setSimulating(true);
        try {
            await simulateBall(matchId);
        } catch (err) {
            toast.error(err.response?.data?.message || "Simulation failed");
        } finally {
            setSimulating(false);
        }
    };

    const recentBalls = balls.slice(-12);
    const reversedBalls = [...balls].reverse();

    return (
        <div className={styles.page}>
            <Navbar />
            <main className={styles.container}>
                <div className={styles.topBar}>
                    <Link to="/matches" className={styles.backLink}>
                        ← All Matches
                    </Link>
                    <span
                        role="status"
                        aria-live="polite"
                        className={`${styles.statusPill} ${
                            status === "live"
                                ? styles.statusLive
                                : status === "reconnecting"
                                  ? styles.statusReconnecting
                                  : ""
                        }`}
                    >
                        <span className={styles.dot} />
                        {status === "live"
                            ? "WebSocket Live"
                            : status === "reconnecting"
                              ? "Reconnecting..."
                              : "Connecting..."}
                    </span>
                </div>

                {error && <p className={styles.errorText}>{error}</p>}

                <section className={styles.scoreboard} aria-live="polite">
                    <div className={styles.matchMeta}>
                        <div>
                            <span className={styles.liveTag}>LIVE</span>{" "}
                            <strong>{match?.title || `Match ${matchId}`}</strong>
                            {match?.venue ? ` • ${match.venue}` : ""}
                        </div>
                        {isAdmin && (
                            <button
                                type="button"
                                className={styles.simBtn}
                                onClick={handleSimulate}
                                disabled={simulating}
                            >
                                {simulating ? "Simulating..." : "+ Simulate Ball (Admin)"}
                            </button>
                        )}
                    </div>

                    <div className={styles.scoreMain}>
                        <div>
                            <span className={styles.scoreNumber}>
                                {stats?.battingTeam || "IND"} {stats?.runs ?? 0}/{stats?.wickets ?? 0}
                            </span>
                            <span className={styles.oversText}>({stats?.overs ?? "0.0"} ov)</span>
                        </div>
                        <div className={styles.rateRow}>
                            <span>Innings {currentInnings}</span>
                            <span>CRR: {stats?.runRate ?? "0.00"}</span>
                            {stats?.target ? <span>Target: {stats.target}</span> : null}
                            {stats?.requiredRunRate ? <span>RRR: {stats.requiredRunRate}</span> : null}
                        </div>
                    </div>

                    <div className={styles.recentStrip} aria-label="Recent deliveries">
                        <span style={{ fontSize: "0.8rem", fontWeight: 700, opacity: 0.9 }}>
                            Recent:
                        </span>
                        {recentBalls.length === 0 ? (
                            <span style={{ fontSize: "0.82rem", opacity: 0.8 }}>
                                Waiting for first delivery...
                            </span>
                        ) : (
                            recentBalls.map((b) => (
                                <span key={b.seq} className={getBallClass(b)} title={`Seq ${b.seq}`}>
                                    {getBallLabel(b)}
                                </span>
                            ))
                        )}
                    </div>
                </section>

                {inningsSummary && (
                    <section className={styles.card} style={{ marginBottom: 16 }}>
                        <h2 className={styles.cardTitle}>AI Innings Summary</h2>
                        <ul style={{ paddingLeft: 18 }}>
                            {inningsSummary.map((line, i) => (
                                <li key={i} style={{ marginBottom: 4 }}>
                                    {line}
                                </li>
                            ))}
                        </ul>
                    </section>
                )}

                <div className={styles.tabs} role="tablist" aria-label="Match centre sections">
                    {[
                        { id: "all", label: "All Panels" },
                        { id: "commentary", label: "Ball-by-Ball" },
                        { id: "predictions", label: "Predictions & Leaderboard" },
                        { id: "chat", label: "Fan Chat" },
                        { id: "ask", label: "Ask the Match" },
                    ].map((tab) => (
                        <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={activeTab === tab.id}
                            className={`${styles.tabBtn} ${activeTab === tab.id ? styles.tabActive : ""}`}
                            onClick={() => setActiveTab(tab.id)}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                <div className={styles.grid}>
                    {(activeTab === "all" || activeTab === "commentary") && (
                        <section className={styles.card} aria-label="Ball-by-ball commentary">
                            <div className={styles.cardTitle}>
                                <span>Ball-by-Ball AI Commentary</span>
                                <span className={styles.muted}>{balls.length} balls loaded</span>
                            </div>
                            {reversedBalls.length === 0 ? (
                                <p className={styles.muted}>No deliveries yet. Simulator will push a ball every ~2.5s.</p>
                            ) : (
                                <div className={styles.feedList}>
                                    {reversedBalls.map((ball) => (
                                        <div key={ball.seq} className={styles.feedItem}>
                                            <div className={styles.overLabel}>
                                                {ball.over - 1}.{ball.ballInOver}
                                                <span className={styles.seqSub}>#{ball.seq}</span>
                                            </div>
                                            <span className={getBallClass(ball)}>{getBallLabel(ball)}</span>
                                            <div>
                                                <div style={{ fontSize: "0.92rem", lineHeight: 1.4 }}>
                                                    {ball.commentary}
                                                </div>
                                                <div className={styles.muted} style={{ marginTop: 2 }}>
                                                    {ball.batsman} vs {ball.bowler}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>
                    )}

                    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                        {(activeTab === "all" || activeTab === "predictions") && (
                            <section className={styles.card} aria-label="Over predictions and leaderboard">
                                <div className={styles.cardTitle}>
                                    <span>Predict Over {nextOver} (Innings {currentInnings})</span>
                                    <span className={styles.muted}>10 pts exact • 3 pts near</span>
                                </div>

                                <div className={styles.bucketGrid}>
                                    {BUCKETS.map((bucket) => {
                                        const isSelected = currentOverPrediction?.bucket === bucket;
                                        return (
                                            <button
                                                key={bucket}
                                                type="button"
                                                disabled={predicting || Boolean(currentOverPrediction)}
                                                className={`${styles.bucketBtn} ${
                                                    isSelected ? styles.bucketSelected : ""
                                                }`}
                                                onClick={() => handlePredict(bucket)}
                                            >
                                                {bucket} runs
                                            </button>
                                        );
                                    })}
                                </div>

                                {currentOverPrediction ? (
                                    <p className={styles.muted}>
                                        Locked in: <strong>{currentOverPrediction.bucket}</strong> for Over{" "}
                                        {nextOver}.
                                    </p>
                                ) : !isAuthenticated ? (
                                    <p className={styles.muted}>
                                        <Link to="/login" style={{ color: "#007a5e", fontWeight: 700 }}>
                                            Sign in
                                        </Link>{" "}
                                        to predict and climb the leaderboard.
                                    </p>
                                ) : null}

                                <h3 style={{ fontSize: "0.95rem", marginTop: 14, marginBottom: 8 }}>
                                    Live Leaderboard
                                </h3>
                                {leaderboard.length === 0 ? (
                                    <p className={styles.muted}>No scored predictions yet.</p>
                                ) : (
                                    <table className={styles.table}>
                                        <thead>
                                            <tr>
                                                <th>#</th>
                                                <th>Fan</th>
                                                <th>Pts</th>
                                                <th>Exact</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {leaderboard.slice(0, 8).map((row) => (
                                                <tr key={row.userId}>
                                                    <td>{row.rank}</td>
                                                    <td>{row.userName}</td>
                                                    <td>
                                                        <strong>{row.points}</strong>
                                                    </td>
                                                    <td>{row.exactHits}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}
                            </section>
                        )}

                        {(activeTab === "all" || activeTab === "ask") && (
                            <section className={styles.card} aria-label="Ask the match AI">
                                <div className={styles.cardTitle}>
                                    <span>Ask the Match (AI)</span>
                                    <span className={styles.muted}>Data-grounded</span>
                                </div>

                                <div className={styles.chips}>
                                    {QUICK_QUESTIONS.map((q) => (
                                        <button
                                            key={q}
                                            type="button"
                                            className={styles.chip}
                                            onClick={() => handleAsk(q)}
                                        >
                                            {q}
                                        </button>
                                    ))}
                                </div>

                                <form
                                    className={styles.formRow}
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        handleAsk();
                                    }}
                                >
                                    <input
                                        type="text"
                                        className={styles.input}
                                        aria-label="Ask a question about the match"
                                        placeholder="Ask e.g. Who is the top scorer?"
                                        value={question}
                                        onChange={(e) => setQuestion(e.target.value)}
                                    />
                                    <button type="submit" className={styles.primaryBtn} disabled={asking}>
                                        {asking ? "..." : "Ask"}
                                    </button>
                                </form>

                                {answer && <div className={styles.answerBox}>{answer}</div>}
                            </section>
                        )}

                        {(activeTab === "all" || activeTab === "chat") && (
                            <section className={styles.card} aria-label="Live fan chat">
                                <div className={styles.cardTitle}>
                                    <span>Fan Chat</span>
                                    <span className={styles.muted}>AI moderated • 5 msg/10s</span>
                                </div>

                                <div className={styles.chatBox}>
                                    {chatMessages.length === 0 ? (
                                        <p className={styles.muted}>No messages yet. Say hello!</p>
                                    ) : (
                                        chatMessages.map((msg) => (
                                            <div key={msg._id} className={styles.chatMsg}>
                                                <span className={styles.chatAuthor}>{msg.userName}:</span>
                                                <span>{msg.text}</span>
                                            </div>
                                        ))
                                    )}
                                </div>

                                <form className={styles.formRow} onSubmit={handleSendChat}>
                                    <input
                                        type="text"
                                        className={styles.input}
                                        aria-label="Chat message"
                                        placeholder={isAuthenticated ? "Cheer for your team..." : "Log in to chat"}
                                        value={chatText}
                                        onChange={(e) => setChatText(e.target.value)}
                                    />
                                    <button
                                        type="submit"
                                        className={styles.primaryBtn}
                                        disabled={sendingChat}
                                    >
                                        {sendingChat ? "..." : "Send"}
                                    </button>
                                </form>
                                {chatError && <p className={styles.errorText}>{chatError}</p>}
                            </section>
                        )}
                    </div>
                </div>
            </main>
        </div>
    );
}
