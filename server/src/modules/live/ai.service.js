const ABUSE_PATTERNS = [
    /\b(fuck|shit|bitch|asshole|bastard|dick|cunt|slut|whore)\b/i,
    /\b(idiot|moron|stupid|dumbass|loser|scum|trash)\b/i,
    /\b(kill\s+yourself|kys|die\b|hate\s+you|terrorist)\b/i,
    /\b(mc|bc|chutiya|madarchod|behenchod|harami|kamina)\b/i,
];

export async function moderateChatText(text) {
    const normalized = String(text || "").trim();
    if (!normalized) {
        return { allowed: false, reason: "Message cannot be empty" };
    }

    for (const pattern of ABUSE_PATTERNS) {
        if (pattern.test(normalized)) {
            return { allowed: false, reason: "Message contains abusive or inappropriate language" };
        }
    }

    const geminiKey = process.env.GEMINI_API_KEY;
    if (geminiKey) {
        try {
            const resp = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        contents: [
                            {
                                parts: [
                                    {
                                        text: `You are a strict chat moderator for a live cricket fan chat. Reply ONLY with "ALLOW" or "BLOCK". Block hate speech, slurs, harassment, threats, or profanity. Message: ${JSON.stringify(normalized)}`,
                                    },
                                ],
                            },
                        ],
                    }),
                }
            );
            if (resp.ok) {
                const json = await resp.json();
                const verdict = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim()?.toUpperCase() || "";
                if (verdict.includes("BLOCK")) {
                    return { allowed: false, reason: "Message flagged by AI moderation" };
                }
            }
        } catch {
            // Fall back to local moderation if external LLM fails
        }
    }

    return { allowed: true };
}

export function buildDeterministicCommentary(ball) {
    const overBall = `${ball.over - 1}.${ball.ballInOver}`;
    if (ball.isWicket) {
        return `${overBall} WICKET! ${ball.bowler} strikes — ${ball.batsman} is out (${ball.wicketType || "OUT"})! Score: ${ball.scoreSnapshot?.runs}/${ball.scoreSnapshot?.wickets}.`;
    }
    if (ball.extraType === "WIDE") {
        return `${overBall} Wide ball by ${ball.bowler}, ${ball.runs} extra run${ball.runs > 1 ? "s" : ""} added to the total.`;
    }
    if (ball.extraType === "NO_BALL") {
        return `${overBall} No-ball from ${ball.bowler}! ${ball.batsman} picks up ${ball.runs} run${ball.runs === 1 ? "" : "s"} in total.`;
    }
    if (ball.batsmanRuns === 6) {
        return `${overBall} SIX! ${ball.batsman} launches ${ball.bowler} deep into the stands!`;
    }
    if (ball.batsmanRuns === 4) {
        return `${overBall} FOUR! ${ball.batsman} cracks ${ball.bowler} to the boundary.`;
    }
    if (ball.runs === 0) {
        return `${overBall} Dot ball! Tight delivery from ${ball.bowler} to ${ball.batsman}.`;
    }
    return `${overBall} ${ball.batsman} works ${ball.bowler} for ${ball.runs} run${ball.runs === 1 ? "" : "s"}.`;
}

export async function generateBallCommentary(ball) {
    const fallback = buildDeterministicCommentary(ball);
    const geminiKey = process.env.GEMINI_API_KEY;
    if (!geminiKey) {
        return fallback;
    }

    try {
        const resp = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`,
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    contents: [
                        {
                            parts: [
                                {
                                    text: `Write ONE short, vivid cricket commentary line using ONLY the facts in this delivery JSON. Do NOT invent any player, shot detail not implied by runs, or statistic. Data: ${JSON.stringify({
                                        over: ball.over,
                                        ballInOver: ball.ballInOver,
                                        batsman: ball.batsman,
                                        bowler: ball.bowler,
                                        runs: ball.runs,
                                        batsmanRuns: ball.batsmanRuns,
                                        extraType: ball.extraType,
                                        isWicket: ball.isWicket,
                                        wicketType: ball.wicketType,
                                        score: `${ball.scoreSnapshot?.runs}/${ball.scoreSnapshot?.wickets}`,
                                    })}`,
                                },
                            ],
                        },
                    ],
                }),
            }
        );
        if (resp.ok) {
            const json = await resp.json();
            const text = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
            if (text) return text.replace(/\s+/g, " ");
        }
    } catch {
        // Fallback to deterministic commentary
    }

    return fallback;
}

export function buildInningsSummary(stats) {
    const topBatter = stats.battingLeaders?.[0];
    const topBowler = stats.bowlingLeaders?.[0];
    return [
        `Innings ${stats.innings} finished at ${stats.runs}/${stats.wickets} in ${stats.overs} overs (RR ${stats.runRate}).`,
        topBatter
            ? `Top scorer: ${topBatter.name} with ${topBatter.runs} runs off ${topBatter.balls} balls (${topBatter.fours}x4, ${topBatter.sixes}x6).`
            : `No batting records were logged in this innings.`,
        topBowler
            ? `Leading bowler: ${topBowler.name} with ${topBowler.wickets} wicket(s) for ${topBowler.runsConceded} runs.`
            : `No bowling records were logged in this innings.`,
    ];
}

export async function askMatchQuestion(question, matchContext) {
    const q = String(question || "").trim().toLowerCase();
    if (!q) {
        return "Please ask a question about the match.";
    }

    const {
        matchTitle,
        scoreSnapshot,
        battingLeaders = [],
        bowlingLeaders = [],
        totalBalls = 0,
        lastBall = null,
    } = matchContext;

    if (totalBalls === 0) {
        return "No deliveries have been recorded yet for this match, so there are no match stats to answer from.";
    }

    // Grounded LLM path if GEMINI_API_KEY is configured
    const geminiKey = process.env.GEMINI_API_KEY;
    if (geminiKey) {
        try {
            const resp = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        contents: [
                            {
                                parts: [
                                    {
                                        text: `You are "Ask the Match", a strictly grounded cricket stats assistant.
RULES:
1. Answer ONLY using the JSON context below.
2. NEVER invent, estimate, or extrapolate any number, player, or event not in the JSON.
3. If the JSON does not contain enough information to answer the question, reply: "I cannot answer that from the stored match data."

CONTEXT: ${JSON.stringify(matchContext)}
QUESTION: ${question}`,
                                    },
                                ],
                            },
                        ],
                    }),
                }
            );
            if (resp.ok) {
                const json = await resp.json();
                const text = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
                if (text) return text;
            }
        } catch {
            // Fall through to deterministic grounded responder
        }
    }

    if (/(top\s*scorer|most\s*runs|highest\s*scorer|leading\s*run)/i.test(q)) {
        const top = battingLeaders[0];
        if (!top) return "No batting stats are available in the stored match data.";
        return `${top.name} is the top scorer with ${top.runs} runs off ${top.balls} balls (${top.fours} fours, ${top.sixes} sixes).`;
    }

    if (/(top\s*bowler|most\s*wickets|leading\s*wicket|best\s*bowler|who\s*took\s*the\s*most\s*wickets)/i.test(q)) {
        const top = bowlingLeaders[0];
        if (!top) return "No bowling stats are available in the stored match data.";
        return `${top.name} is the leading wicket-taker with ${top.wickets} wicket(s) for ${top.runsConceded} runs in ${top.balls} legal balls.`;
    }

    if (/(score|total|runs|wickets|overs|run\s*rate|crr|target|rrr)/i.test(q)) {
        const targetPart = scoreSnapshot?.target ? ` Target is ${scoreSnapshot.target}.` : "";
        return `${matchTitle}: ${scoreSnapshot?.battingTeam || "Batting team"} is ${scoreSnapshot?.runs ?? 0}/${scoreSnapshot?.wickets ?? 0} in ${scoreSnapshot?.overs ?? "0.0"} overs (Run Rate: ${scoreSnapshot?.runRate ?? "0.00"}).${targetPart}`;
    }

    if (/(last\s*ball|latest\s*ball|recent\s*delivery|what\s*happened)/i.test(q)) {
        if (!lastBall) return "No deliveries are recorded yet.";
        return `Last ball (seq ${lastBall.seq}): ${lastBall.commentary || buildDeterministicCommentary(lastBall)}`;
    }

    if (/(how\s*many\s*balls|deliveries|sixes|fours|boundaries)/i.test(q)) {
        const totalFours = battingLeaders.reduce((sum, b) => sum + b.fours, 0);
        const totalSixes = battingLeaders.reduce((sum, b) => sum + b.sixes, 0);
        return `Recorded deliveries: ${totalBalls}. Total boundaries so far: ${totalFours} fours and ${totalSixes} sixes.`;
    }

    return "I can only answer questions grounded in the stored match data (score, overs, run rate, top scorer, top bowler, boundaries, and last delivery). The stored data does not contain an answer to that question.";
}

