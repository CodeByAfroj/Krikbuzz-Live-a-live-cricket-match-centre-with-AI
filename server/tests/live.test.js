import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import WebSocket from "ws";

import createApp from "../src/app.js";
import connectDB from "../src/shared/config/db.config.js";
import { computeMatchStats, ensureDefaultUsers } from "../src/modules/live/live.service.js";
import { askMatchQuestion, moderateChatText } from "../src/modules/live/ai.service.js";
import { attachWebSocketHub } from "../src/modules/live/ws.hub.js";
import LiveBall from "../src/shared/models/liveBall.model.js";
import Prediction from "../src/shared/models/prediction.model.js";
import ChatMessage from "../src/shared/models/chatMessage.model.js";
import User from "../src/shared/models/user.model.js";

test("computeMatchStats counts only legal balls in overs and computes run rate accurately", () => {
    const balls = [
        { innings: 1, legalBall: true, runs: 4, batsmanRuns: 4, extraType: "NONE", isWicket: false, batsman: "Virat Kohli", bowler: "Pat Cummins" },
        { innings: 1, legalBall: false, runs: 1, batsmanRuns: 0, extraType: "WIDE", isWicket: false, batsman: "Virat Kohli", bowler: "Pat Cummins" },
        { innings: 1, legalBall: true, runs: 6, batsmanRuns: 6, extraType: "NONE", isWicket: false, batsman: "Virat Kohli", bowler: "Pat Cummins" },
        { innings: 1, legalBall: true, runs: 0, batsmanRuns: 0, extraType: "NONE", isWicket: true, batsman: "Virat Kohli", bowler: "Pat Cummins" },
    ];

    const stats = computeMatchStats(balls, "unit-test");
    assert.equal(stats.runs, 11);
    assert.equal(stats.wickets, 1);
    assert.equal(stats.legalBalls, 3);
    assert.equal(stats.overs, "0.3");
    assert.equal(stats.runRate, "22.00");
    assert.equal(stats.battingLeaders[0].name, "Virat Kohli");
    assert.equal(stats.battingLeaders[0].runs, 10);
    assert.equal(stats.bowlingLeaders[0].wickets, 1);
});

test("moderateChatText allows clean messages and blocks abusive language", async () => {
    const ok = await moderateChatText("What a six by Kohli!");
    assert.equal(ok.allowed, true);

    const blocked = await moderateChatText("you are an idiot");
    assert.equal(blocked.allowed, false);
});

test("askMatchQuestion answers from stored data and refuses ungrounded questions", async () => {
    const answer = await askMatchQuestion("Who is the top scorer?", {
        matchTitle: "IND vs AUS",
        scoreSnapshot: { runs: 45, wickets: 1, overs: "5.0", runRate: "9.00", battingTeam: "IND" },
        battingLeaders: [{ name: "Rohit Sharma", runs: 28, balls: 15, fours: 4, sixes: 1 }],
        bowlingLeaders: [{ name: "Mitchell Starc", wickets: 1, runsConceded: 18, balls: 12 }],
        totalBalls: 30,
        lastBall: null,
    });
    assert.match(answer, /Rohit Sharma/);
    assert.match(answer, /28/);

    const refused = await askMatchQuestion("What is the weather forecast tomorrow?", {
        matchTitle: "IND vs AUS",
        scoreSnapshot: { runs: 45, wickets: 1, overs: "5.0", runRate: "9.00", battingTeam: "IND" },
        battingLeaders: [{ name: "Rohit Sharma", runs: 28, balls: 15, fours: 4, sixes: 1 }],
        bowlingLeaders: [],
        totalBalls: 30,
        lastBall: null,
    });
    assert.match(refused, /stored data does not contain/i);
});

test("Krikbuzz Live HTTP + WebSocket contract suite", async (t) => {
    const conn = await connectDB();
    await ensureDefaultUsers();

    const testMatchId = `contract-${Date.now()}`;
    const fanEmail = `fan-${Date.now()}@test.local`;

    const app = createApp();
    const server = http.createServer(app);
    attachWebSocketHub(server);

    await new Promise((resolve) => server.listen(0, resolve));
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;
    const wsUrl = `ws://127.0.0.1:${port}`;

    t.after(async () => {
        await Promise.all([
            LiveBall.deleteMany({ matchId: testMatchId }),
            Prediction.deleteMany({ matchId: testMatchId }),
            ChatMessage.deleteMany({ matchId: testMatchId }),
            User.deleteMany({ email: fanEmail }),
        ]);
        await new Promise((resolve) => server.close(resolve));
        await conn.close();
    });

    // 1. GET /api/health -> { status: "ok" }
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    assert.deepEqual(await healthRes.json(), { status: "ok" });

    // 2. Signup fan & login admin
    const signupRes = await fetch(`${baseUrl}/api/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Test Fan", email: fanEmail, password: "Password123" }),
    });
    assert.equal(signupRes.status, 201);
    const signupJson = await signupRes.json();
    assert.ok(signupJson.token);
    assert.equal(signupJson.user.role, "fan");
    const fanToken = signupJson.token;

    const adminLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "admin@krikbuzz.live", password: "Admin@123" }),
    });
    assert.equal(adminLoginRes.status, 200);
    const adminJson = await adminLoginRes.json();
    assert.ok(adminJson.token);
    assert.equal(adminJson.user.role, "admin");
    const adminToken = adminJson.token;

    // 3. Simulate is admin-only
    const fanSimRes = await fetch(`${baseUrl}/api/matches/${testMatchId}/simulate`, {
        method: "POST",
        headers: { Authorization: `Bearer ${fanToken}` },
    });
    assert.equal(fanSimRes.status, 403);

    // 4. Prediction for over 2 before over 2 starts
    const predRes = await fetch(`${baseUrl}/api/matches/${testMatchId}/predictions`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${fanToken}`,
        },
        body: JSON.stringify({ innings: 1, over: 2, bucket: "6-10" }),
    });
    assert.equal(predRes.status, 201);

    // Duplicate prediction rejected
    const dupPredRes = await fetch(`${baseUrl}/api/matches/${testMatchId}/predictions`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${fanToken}`,
        },
        body: JSON.stringify({ innings: 1, over: 2, bucket: "0-5" }),
    });
    assert.equal(dupPredRes.status, 409);

    // 5. Admin simulates ball 1 & WebSocket receives it
    const wsPromise = new Promise((resolve, reject) => {
        const ws = new WebSocket(`${wsUrl}/ws?matchId=${testMatchId}&since=0`);
        ws.on("message", (raw) => {
            const msg = JSON.parse(raw.toString());
            if (msg.type === "ball") {
                ws.close();
                resolve(msg);
            }
        });
        ws.on("error", reject);
        setTimeout(() => reject(new Error("WebSocket timeout")), 5000);
    });

    const simRes = await fetch(`${baseUrl}/api/matches/${testMatchId}/simulate`, {
        method: "POST",
        headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(simRes.status, 201);
    const wsBall = await wsPromise;
    assert.equal(wsBall.type, "ball");
    assert.equal(wsBall.seq, 1);

    // 6. GET /balls?since=0 and replay since=1
    const ballsAll = await (await fetch(`${baseUrl}/api/matches/${testMatchId}/balls?since=0`)).json();
    assert.equal(ballsAll.balls.length, 1);
    const ballsSince1 = await (await fetch(`${baseUrl}/api/matches/${testMatchId}/balls?since=1`)).json();
    assert.equal(ballsSince1.balls.length, 0);

    // 7. Chat moderation (422) and rate limit (429 after 5 msgs/10s)
    const badChat = await fetch(`${baseUrl}/api/matches/${testMatchId}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${fanToken}` },
        body: JSON.stringify({ text: "you are stupid" }),
    });
    assert.equal(badChat.status, 422);

    for (let i = 0; i < 5; i++) {
        const okChat = await fetch(`${baseUrl}/api/matches/${testMatchId}/chat`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${fanToken}` },
            body: JSON.stringify({ text: `Go India! #${i}` }),
        });
        assert.equal(okChat.status, 201);
    }
    const rateLimited = await fetch(`${baseUrl}/api/matches/${testMatchId}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${fanToken}` },
        body: JSON.stringify({ text: "6th message" }),
    });
    assert.equal(rateLimited.status, 429);

    // 8. Ask the match & leaderboard
    const askRes = await fetch(`${baseUrl}/api/matches/${testMatchId}/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: "What is the current score?" }),
    });
    assert.equal(askRes.status, 200);
    const askJson = await askRes.json();
    assert.ok(typeof askJson.answer === "string" && askJson.answer.length > 0);

    const lbRes = await fetch(`${baseUrl}/api/matches/${testMatchId}/leaderboard`);
    assert.equal(lbRes.status, 200);
});

