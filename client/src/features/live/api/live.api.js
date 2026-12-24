import axiosInstance from "@/lib/axios";

export const getLiveOverview = async (matchId) => {
    const { data } = await axiosInstance.get(`/matches/${matchId}/live-overview`);
    return data;
};

export const getBallsSince = async (matchId, since = 0) => {
    const { data } = await axiosInstance.get(`/matches/${matchId}/balls`, {
        params: { since },
    });
    return data.balls || [];
};

export const submitPrediction = async (matchId, payload) => {
    const { data } = await axiosInstance.post(`/matches/${matchId}/predictions`, payload);
    return data.prediction;
};

export const getMyPredictions = async (matchId) => {
    const { data } = await axiosInstance.get(`/matches/${matchId}/predictions/me`);
    return data.predictions || [];
};

export const getLeaderboard = async (matchId) => {
    const { data } = await axiosInstance.get(`/matches/${matchId}/leaderboard`);
    return data.leaderboard || [];
};

export const getChatMessages = async (matchId) => {
    const { data } = await axiosInstance.get(`/matches/${matchId}/chat`);
    return data.messages || [];
};

export const postChatMessage = async (matchId, text) => {
    const { data } = await axiosInstance.post(`/matches/${matchId}/chat`, { text });
    return data.message;
};

export const askMatch = async (matchId, question) => {
    const { data } = await axiosInstance.post(`/matches/${matchId}/ask`, { question });
    return data.answer;
};

export const simulateBall = async (matchId) => {
    const { data } = await axiosInstance.post(`/matches/${matchId}/simulate`);
    return data.ball;
};

