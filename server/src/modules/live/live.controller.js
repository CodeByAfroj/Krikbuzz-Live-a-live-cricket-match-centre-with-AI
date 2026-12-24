import {
    askMatch,
    getChatMessages,
    getDemoMatchSummary,
    getLeaderboard,
    getMatchBalls,
    getMatchLiveOverview,
    getUserPredictions,
    postChatMessage,
    simulateSingleBall,
    submitPrediction,
} from "./live.service.js";

export const getBallsController = async (req, res) => {
    const { id } = req.params;
    const sinceRaw = Number.parseInt(req.query.since || "0", 10);
    const since = Number.isFinite(sinceRaw) && sinceRaw >= 0 ? sinceRaw : 0;

    const balls = await getMatchBalls(id, since);
    return res.status(200).json({ balls });
};

export const getLiveOverviewController = async (req, res) => {
    const { id } = req.params;
    const overview = await getMatchLiveOverview(id);
    const demoMatch = id === "demo" ? await getDemoMatchSummary() : null;
    return res.status(200).json({
        success: true,
        match: demoMatch,
        ...overview,
    });
};

export const postPredictionController = async (req, res) => {
    const { id } = req.params;
    const { innings, over, bucket } = req.body;
    const prediction = await submitPrediction({
        matchId: id,
        userId: req.user.id,
        userName: req.user.name || req.user.email,
        innings,
        over,
        bucket,
    });

    return res.status(201).json({
        success: true,
        prediction,
    });
};

export const getUserPredictionsController = async (req, res) => {
    const { id } = req.params;
    const predictions = await getUserPredictions(id, req.user.id);
    return res.status(200).json({
        success: true,
        predictions,
    });
};

export const getLeaderboardController = async (req, res) => {
    const { id } = req.params;
    const leaderboard = await getLeaderboard(id);
    return res.status(200).json({
        success: true,
        leaderboard,
    });
};

export const getChatController = async (req, res) => {
    const { id } = req.params;
    const messages = await getChatMessages(id);
    return res.status(200).json({
        success: true,
        messages,
    });
};

export const postChatController = async (req, res) => {
    const { id } = req.params;
    const { text } = req.body;
    const message = await postChatMessage({
        matchId: id,
        userId: req.user.id,
        userName: req.user.name || req.user.email,
        text,
    });

    return res.status(201).json({
        success: true,
        message,
    });
};

export const askMatchController = async (req, res) => {
    const { id } = req.params;
    const { question } = req.body;
    const answer = await askMatch(id, question);
    return res.status(200).json({ answer });
};

export const simulateBallController = async (req, res) => {
    const { id } = req.params;
    const ball = await simulateSingleBall(id);
    return res.status(201).json({
        success: true,
        ball,
    });
};

