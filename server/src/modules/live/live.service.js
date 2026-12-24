import LiveBall from "../../shared/models/liveBall.model.js";
import Prediction from "../../shared/models/prediction.model.js";
import ChatMessage from "../../shared/models/chatMessage.model.js";
import User from "../../shared/models/user.model.js";
import BadRequest from "../../shared/errors/badrequest.error.js";
import Conflict from "../../shared/errors/conflict.error.js";
import ApiError from "../../shared/utils/ApiError.util.js";
import logger from "../../shared/config/logger.config.js";
import {
    askMatchQuestion,
    buildDeterministicCommentary,
    buildInningsSummary,
    generateBallCommentary,
    moderateChatText,
} from "./ai.service.js";
import { broadcastBall, broadcastEvent } from "./ws.hub.js";

const VALID_BUCKETS = ["0-5", "6-10", "11+"];
const BUCKET_INDEX = { "0-5": 0, "6-10": 1, "11+": 2 };

// Sliding window rate limiter: 5 messages per 10 seconds per user
const chatRateMap = new Map();
const CHAT_WINDOW_MS = 10_000;
const CHAT_MAX_MESSAGES = 5;

const DEMO_TEAM_1 = {
    _id: "demo-ind",
    name: "India",
    shortName: "IND",
    batters: ["Rohit Sharma", "Shubman Gill", "Virat Kohli", "Suryakumar Yadav", "Hardik Pandya", "Rishabh Pant", "Ravindra Jadeja", "Axar Patel", "Kuldeep Yadav", "Jasprit Bumrah", "Mohammed Siraj"],
    bowlers: ["Pat Cummins", "Mitchell Starc", "Josh Hazlewood", "Adam Zampa", "Glenn Maxwell"],
};

const DEMO_TEAM_2 = {
    _id: "demo-aus",
    name: "Australia",
    shortName: "AUS",
    batters: ["Travis Head", "Mitchell Marsh", "Steve Smith", "Glenn Maxwell", "Marcus Stoinis", "Tim David", "Matthew Wade", "Pat Cummins", "Mitchell Starc", "Adam Zampa", "Josh Hazlewood"],
    bowlers: ["Jasprit Bumrah", "Mohammed Siraj", "Hardik Pandya", "Kuldeep Yadav", "Axar Patel"],
};

const DEMO_OUTCOMES = [
    { runs: 0, batsmanRuns: 0, extraType: "NONE", isWicket: false },
    { runs: 1, batsmanRuns: 1, extraType: "NONE", isWicket: false },
    { runs: 1, batsmanRuns: 1, extraType: "NONE", isWicket: false },
    { runs: 2, batsmanRuns: 2, extraType: "NONE", isWicket: false },
    { runs: 4, batsmanRuns: 4, extraType: "NONE", isWicket: false },
    { runs: 6, batsmanRuns: 6, extraType: "NONE", isWicket: false },
    { runs: 0, batsmanRuns: 0, extraType: "NONE", isWicket: true, wicketType: "CAUGHT" },
    { runs: 1, batsmanRuns: 0, extraType: "WIDE", isWicket: false },
    { runs: 1, batsmanRuns: 1, extraType: "NONE", isWicket: false },
    { runs: 4, batsmanRuns: 4, extraType: "NONE", isWicket: false },
    { runs: 0, batsmanRuns: 0, extraType: "NONE", isWicket: false },
    { runs: 2, batsmanRuns: 2, extraType: "NONE", isWicket: false },
];

let demoInterval = null;
let demoSimRunning = false;

function formatOvers(legalBalls) {
    return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

function getBucketForRuns(overRuns) {
    if (overRuns <= 5) return "0-5";
    if (overRuns <= 10) return "6-10";
    return "11+";
}

function computePredictionPoints(predictedBucket, actualBucket) {
    if (predictedBucket === actualBucket) return 10;
    const diff = Math.abs(BUCKET_INDEX[predictedBucket] - BUCKET_INDEX[actualBucket]);
    return diff === 1 ? 3 : 0;
}

export function computeMatchStats(balls, matchId = "demo") {
    const latestInnings = balls.length > 0 ? balls[balls.length - 1].innings : 1;
    const inningsBalls = balls.filter((b) => b.innings === latestInnings);
    const firstInningsBalls = balls.filter((b) => b.innings === 1);

    const runs = inningsBalls.reduce((sum, b) => sum + b.runs, 0);
    const wickets = inningsBalls.filter((b) => b.isWicket).length;
    const legalBalls = inningsBalls.filter((b) => b.legalBall).length;
    const overs = formatOvers(legalBalls);
    const runRate = legalBalls > 0 ? ((runs * 6) / legalBalls).toFixed(2) : "0.00";

    let target = null;
    let requiredRunRate = null;
    if (latestInnings === 2) {
        const firstRuns = firstInningsBalls.reduce((sum, b) => sum + b.runs, 0);
        target = firstRuns + 1;
        const ballsRemaining = Math.max(0, 120 - legalBalls);
        const runsNeeded = Math.max(0, target - runs);
        requiredRunRate = ballsRemaining > 0 ? ((runsNeeded * 6) / ballsRemaining).toFixed(2) : "0.00";
    }

    const battingMap = new Map();
    const bowlingMap = new Map();

    for (const b of inningsBalls) {
        if (!battingMap.has(b.batsman)) {
            battingMap.set(b.batsman, { name: b.batsman, runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false });
        }
        const bat = battingMap.get(b.batsman);
        bat.runs += b.batsmanRuns;
        if (b.extraType !== "WIDE") bat.balls += 1;
        if (b.batsmanRuns === 4) bat.fours += 1;
        if (b.batsmanRuns === 6) bat.sixes += 1;
        if (b.isWicket) bat.isOut = true;

        if (!bowlingMap.has(b.bowler)) {
            bowlingMap.set(b.bowler, { name: b.bowler, balls: 0, runsConceded: 0, wickets: 0 });
        }
        const bowl = bowlingMap.get(b.bowler);
        if (b.legalBall) bowl.balls += 1;
        if (b.extraType !== "BYE" && b.extraType !== "LEG_BYE") {
            bowl.runsConceded += b.runs;
        }
        if (b.isWicket) bowl.wickets += 1;
    }

    const battingLeaders = [...battingMap.values()].sort((a, b) => b.runs - a.runs);
    const bowlingLeaders = [...bowlingMap.values()].sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded);

    const battingTeam = latestInnings === 1 ? DEMO_TEAM_1.shortName : DEMO_TEAM_2.shortName;
    const bowlingTeam = latestInnings === 1 ? DEMO_TEAM_2.shortName : DEMO_TEAM_1.shortName;

    return {
        matchId,
        innings: latestInnings,
        runs,
        wickets,
        legalBalls,
        overs,
        runRate,
        target,
        requiredRunRate,
        battingTeam,
        bowlingTeam,
        battingLeaders,
        bowlingLeaders,
        currentOver: Math.floor(legalBalls / 6) + 1,
    };
}

export async function getDemoMatchSummary() {
    const balls = await LiveBall.find({ matchId: "demo" }).sort({ seq: 1 }).lean();
    const stats = computeMatchStats(balls, "demo");
    return {
        _id: "demo",
        id: "demo",
        title: "India vs Australia • Live Demo T20",
        matchNumber: "LIVE DEMO",
        matchType: "T20",
        status: "LIVE",
        venue: "Wankhede Stadium",
        city: "Mumbai",
        country: "India",
        startTime: new Date().toISOString(),
        team1: { _id: DEMO_TEAM_1._id, name: DEMO_TEAM_1.name, shortName: DEMO_TEAM_1.shortName },
        team2: { _id: DEMO_TEAM_2._id, name: DEMO_TEAM_2.name, shortName: DEMO_TEAM_2.shortName },
        scoreSnapshot: {
            runs: stats.runs,
            wickets: stats.wickets,
            overs: stats.overs,
            legalBalls: stats.legalBalls,
            runRate: stats.runRate,
            target: stats.target,
            requiredRunRate: stats.requiredRunRate,
            battingTeam: stats.battingTeam,
            bowlingTeam: stats.bowlingTeam,
        },
        currentInnings: stats.innings,
        currentOver: stats.currentOver,
        totalBalls: balls.length,
    };
}

export async function getMatchBalls(matchId, since = 0) {
    const balls = await LiveBall.find({
        matchId,
        seq: { $gt: since },
    })
        .sort({ seq: 1 })
        .lean();

    return balls;
}

export async function getMatchLiveOverview(matchId) {
    const balls = await LiveBall.find({ matchId }).sort({ seq: 1 }).lean();
    const stats = computeMatchStats(balls, matchId);
    const recentBalls = balls.slice(-24);
    const lastBall = balls.length > 0 ? balls[balls.length - 1] : null;
    return {
        matchId,
        stats,
        recentBalls,
        lastSeq: lastBall?.seq || 0,
        totalBalls: balls.length,
    };
}

async function scoreOverPredictions(matchId, innings, over) {
    const overBalls = await LiveBall.find({ matchId, innings, over }).lean();
    if (overBalls.length === 0) return;

    const overRuns = overBalls.reduce((sum, b) => sum + b.runs, 0);
    const actualBucket = getBucketForRuns(overRuns);

    const pending = await Prediction.find({ matchId, innings, over, scored: false });
    if (pending.length === 0) return;

    for (const pred of pending) {
        pred.points = computePredictionPoints(pred.bucket, actualBucket);
        pred.scored = true;
        await pred.save();
    }

    const leaderboard = await getLeaderboard(matchId);
    broadcastEvent(matchId, {
        type: "leaderboard",
        matchId,
        innings,
        over,
        actualBucket,
        overRuns,
        leaderboard,
    });
}

export async function recordLiveBall(matchId, ballInput) {
    const existingBalls = await LiveBall.find({ matchId }).sort({ seq: 1 }).lean();
    const lastSeq = existingBalls.length > 0 ? existingBalls[existingBalls.length - 1].seq : 0;
    const nextSeq = lastSeq + 1;

    const innings = ballInput.innings || (existingBalls.length > 0 ? existingBalls[existingBalls.length - 1].innings : 1);
    const inningsBalls = existingBalls.filter((b) => b.innings === innings);
    const priorLegalBalls = inningsBalls.filter((b) => b.legalBall).length;

    const extraType = ballInput.extraType || "NONE";
    const legalBall = extraType !== "WIDE" && extraType !== "NO_BALL";
    const newLegalBalls = priorLegalBalls + (legalBall ? 1 : 0);

    const over = Math.floor(priorLegalBalls / 6) + 1;
    const ballInOver = (priorLegalBalls % 6) + 1;

    const runs = Number(ballInput.runs ?? 0);
    const batsmanRuns = Number(ballInput.batsmanRuns ?? (extraType === "NONE" ? runs : 0));
    const extras = Number(ballInput.extras ?? (runs - batsmanRuns));
    const isWicket = Boolean(ballInput.isWicket);

    const priorRuns = inningsBalls.reduce((sum, b) => sum + b.runs, 0) + runs;
    const priorWickets = inningsBalls.filter((b) => b.isWicket).length + (isWicket ? 1 : 0);
    const overs = formatOvers(newLegalBalls);
    const runRate = newLegalBalls > 0 ? ((priorRuns * 6) / newLegalBalls).toFixed(2) : "0.00";

    let target = null;
    let requiredRunRate = null;
    if (innings === 2) {
        const firstRuns = existingBalls.filter((b) => b.innings === 1).reduce((sum, b) => sum + b.runs, 0);
        target = firstRuns + 1;
        const ballsRemaining = Math.max(0, 120 - newLegalBalls);
        const runsNeeded = Math.max(0, target - priorRuns);
        requiredRunRate = ballsRemaining > 0 ? ((runsNeeded * 6) / ballsRemaining).toFixed(2) : "0.00";
    }

    const battingTeam = innings === 1 ? DEMO_TEAM_1.shortName : DEMO_TEAM_2.shortName;
    const bowlingTeam = innings === 1 ? DEMO_TEAM_2.shortName : DEMO_TEAM_1.shortName;

    const scoreSnapshot = {
        runs: priorRuns,
        wickets: priorWickets,
        overs,
        legalBalls: newLegalBalls,
        runRate,
        target,
        requiredRunRate,
        battingTeam,
        bowlingTeam,
    };

    const initialCommentary = buildDeterministicCommentary({
        over,
        ballInOver,
        batsman: ballInput.batsman,
        bowler: ballInput.bowler,
        runs,
        batsmanRuns,
        extraType,
        isWicket,
        wicketType: ballInput.wicketType || null,
        scoreSnapshot,
    });

    const created = await LiveBall.create({
        matchId,
        seq: nextSeq,
        innings,
        over,
        ballInOver,
        legalBall,
        runs,
        batsmanRuns,
        extras,
        extraType,
        isWicket,
        wicketType: ballInput.wicketType || null,
        batsman: ballInput.batsman,
        nonStriker: ballInput.nonStriker || "Non-Striker",
        bowler: ballInput.bowler,
        commentary: initialCommentary,
        scoreSnapshot,
    });

    const plainBall = created.toObject();

    // Broadcast immediately (< 1s requirement; never blocked by AI)
    broadcastBall(matchId, plainBall);

    // Non-blocking AI commentary refinement when external LLM is configured
    if (process.env.GEMINI_API_KEY) {
        generateBallCommentary(plainBall)
            .then(async (aiLine) => {
                if (aiLine && aiLine !== initialCommentary) {
                    await LiveBall.updateOne({ _id: created._id }, { $set: { commentary: aiLine } });
                    broadcastEvent(matchId, {
                        type: "commentary_update",
                        matchId,
                        seq: plainBall.seq,
                        commentary: aiLine,
                    });
                }
            })
            .catch(() => {});
    }

    // Score predictions if over just completed
    if (legalBall && newLegalBalls % 6 === 0) {
        await scoreOverPredictions(matchId, innings, over);
    }

    // Emit AI innings summary if innings ended (20 overs or 10 wickets)
    if (priorWickets >= 10 || newLegalBalls >= 120) {
        const updatedBalls = [...existingBalls, plainBall];
        const stats = computeMatchStats(updatedBalls, matchId);
        const highlights = buildInningsSummary(stats);
        broadcastEvent(matchId, {
            type: "innings_summary",
            matchId,
            innings,
            highlights,
        });
    }

    return plainBall;
}

export async function simulateSingleBall(matchId = "demo") {
    const balls = await LiveBall.find({ matchId }).sort({ seq: 1 }).lean();

    let innings = 1;
    let legalInInnings = 0;
    let wicketsInInnings = 0;

    if (balls.length > 0) {
        const last = balls[balls.length - 1];
        innings = last.innings;
        const inningsBalls = balls.filter((b) => b.innings === innings);
        legalInInnings = inningsBalls.filter((b) => b.legalBall).length;
        wicketsInInnings = inningsBalls.filter((b) => b.isWicket).length;

        // Advance to innings 2 or loop back cleanly
        if (legalInInnings >= 120 || wicketsInInnings >= 10) {
            if (innings === 1) {
                innings = 2;
                legalInInnings = 0;
                wicketsInInnings = 0;
            } else {
                // Loop forever for demo match by clearing old innings and keeping seq increasing
                await LiveBall.deleteMany({ matchId });
                await Prediction.deleteMany({ matchId });
                innings = 1;
                legalInInnings = 0;
                wicketsInInnings = 0;
            }
        }
    }

    const battingTeam = innings === 1 ? DEMO_TEAM_1 : DEMO_TEAM_2;
    const bowlingTeam = innings === 1 ? DEMO_TEAM_2 : DEMO_TEAM_1;

    const strikerIdx = Math.min(wicketsInInnings, battingTeam.batters.length - 1);
    const nonStrikerIdx = Math.min(wicketsInInnings + 1, battingTeam.batters.length - 1);
    const bowlerIdx = Math.floor(legalInInnings / 6) % bowlingTeam.bowlers.length;

    const outcome = DEMO_OUTCOMES[Math.floor(Math.random() * DEMO_OUTCOMES.length)];

    return recordLiveBall(matchId, {
        innings,
        batsman: battingTeam.batters[strikerIdx],
        nonStriker: battingTeam.batters[nonStrikerIdx],
        bowler: bowlingTeam.bowlers[bowlerIdx],
        runs: outcome.runs,
        batsmanRuns: outcome.batsmanRuns,
        extras: outcome.runs - outcome.batsmanRuns,
        extraType: outcome.extraType,
        isWicket: outcome.isWicket,
        wicketType: outcome.wicketType || null,
    });
}

export function startDemoSimulator() {
    if (demoInterval) return;

    demoInterval = setInterval(async () => {
        if (demoSimRunning) return;
        demoSimRunning = true;
        try {
            await simulateSingleBall("demo");
        } catch (err) {
            logger.warn({ err }, "Demo simulator tick failed");
        } finally {
            demoSimRunning = false;
        }
    }, 2500);

    logger.info("Krikbuzz Live demo ball simulator started (every 2.5s)");
}

export function stopDemoSimulator() {
    if (demoInterval) {
        clearInterval(demoInterval);
        demoInterval = null;
    }
}

export async function submitPrediction({ matchId, userId, userName, innings, over, bucket }) {
    if (!VALID_BUCKETS.includes(bucket)) {
        throw new BadRequest("Invalid bucket. Must be 0-5, 6-10, or 11+");
    }

    const parsedInnings = Number(innings);
    const parsedOver = Number(over);
    if (!Number.isInteger(parsedInnings) || parsedInnings < 1 || !Number.isInteger(parsedOver) || parsedOver < 1) {
        throw new BadRequest("Valid innings and over numbers are required");
    }

    // Lock prediction once the over has started
    const overStarted = await LiveBall.exists({ matchId, innings: parsedInnings, over: parsedOver });
    if (overStarted) {
        throw new BadRequest("Predictions are locked once the over has started");
    }

    const existing = await Prediction.exists({ matchId, userId, innings: parsedInnings, over: parsedOver });
    if (existing) {
        throw new Conflict("You have already predicted this over");
    }

    const prediction = await Prediction.create({
        matchId,
        userId: String(userId),
        userName: userName || "Fan",
        innings: parsedInnings,
        over: parsedOver,
        bucket,
    });

    return prediction;
}

export async function getLeaderboard(matchId) {
    const rows = await Prediction.aggregate([
        { $match: { matchId } },
        {
            $group: {
                _id: "$userId",
                userName: { $first: "$userName" },
                points: { $sum: { $ifNull: ["$points", 0] } },
                predictions: { $sum: 1 },
                exactHits: {
                    $sum: { $cond: [{ $eq: ["$points", 10] }, 1, 0] },
                },
            },
        },
        { $sort: { points: -1, exactHits: -1, predictions: 1 } },
        { $limit: 25 },
    ]);

    return rows.map((row, idx) => ({
        rank: idx + 1,
        userId: row._id,
        userName: row.userName,
        points: row.points,
        predictions: row.predictions,
        exactHits: row.exactHits,
    }));
}

export async function getUserPredictions(matchId, userId) {
    return Prediction.find({ matchId, userId: String(userId) }).sort({ innings: -1, over: -1 }).lean();
}

export async function postChatMessage({ matchId, userId, userName, text }) {
    const uid = String(userId);
    const now = Date.now();
    const history = (chatRateMap.get(uid) || []).filter((ts) => now - ts < CHAT_WINDOW_MS);

    if (history.length >= CHAT_MAX_MESSAGES) {
        throw new ApiError(429, "Rate limit exceeded: max 5 messages per 10 seconds");
    }

    const cleanText = String(text || "").trim();
    if (!cleanText) {
        throw new BadRequest("Message text is required");
    }

    const moderation = await moderateChatText(cleanText);
    if (!moderation.allowed) {
        throw new ApiError(422, moderation.reason || "Message blocked by AI moderation");
    }

    history.push(now);
    chatRateMap.set(uid, history);

    const saved = await ChatMessage.create({
        matchId,
        userId: uid,
        userName: userName || "Fan",
        text: cleanText,
    });

    const plain = saved.toObject();
    broadcastEvent(matchId, {
        type: "chat",
        matchId,
        message: plain,
    });

    return plain;
}

export async function getChatMessages(matchId, limit = 50) {
    const messages = await ChatMessage.find({ matchId }).sort({ createdAt: -1 }).limit(limit).lean();
    return messages.reverse();
}

export async function askMatch(matchId, question) {
    const balls = await LiveBall.find({ matchId }).sort({ seq: 1 }).lean();
    const stats = computeMatchStats(balls, matchId);
    const lastBall = balls.length > 0 ? balls[balls.length - 1] : null;

    const answer = await askMatchQuestion(question, {
        matchTitle: matchId === "demo" ? "India vs Australia • Live Demo T20" : `Match ${matchId}`,
        scoreSnapshot: {
            runs: stats.runs,
            wickets: stats.wickets,
            overs: stats.overs,
            runRate: stats.runRate,
            target: stats.target,
            battingTeam: stats.battingTeam,
            bowlingTeam: stats.bowlingTeam,
        },
        battingLeaders: stats.battingLeaders,
        bowlingLeaders: stats.bowlingLeaders,
        totalBalls: balls.length,
        lastBall,
    });

    return answer;
}

export async function ensureDefaultUsers() {
    try {
        const adminExists = await User.findOne({ email: "admin@krikbuzz.live" });
        if (!adminExists) {
            await User.create({
                name: "Krikbuzz Admin",
                email: "admin@krikbuzz.live",
                password: "Admin@123",
                role: "admin",
                isVerified: true,
            });
            logger.info("Seeded default admin user: admin@krikbuzz.live / Admin@123");
        }

        const fanExists = await User.findOne({ email: "fan@krikbuzz.live" });
        if (!fanExists) {
            await User.create({
                name: "Cricket Fan",
                email: "fan@krikbuzz.live",
                password: "Fan@123",
                role: "fan",
                isVerified: true,
            });
            logger.info("Seeded default fan user: fan@krikbuzz.live / Fan@123");
        }
    } catch (err) {
        logger.warn({ err }, "Could not ensure default demo users");
    }
}

