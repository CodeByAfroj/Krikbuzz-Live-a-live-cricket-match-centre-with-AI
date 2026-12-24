import express from "express";
import asyncHandler from "../../shared/utils/asynchandler.util.js";
import authMiddleware from "../../shared/middlewares/auth.middleware.js";
import authorize from "../../shared/middlewares/authorize.middleware.js";
import {
    askMatchController,
    getBallsController,
    getChatController,
    getLeaderboardController,
    getLiveOverviewController,
    getUserPredictionsController,
    postChatController,
    postPredictionController,
    simulateBallController,
} from "./live.controller.js";

const router = express.Router();

router.get("/:id/balls", asyncHandler(getBallsController));
router.get("/:id/live-overview", asyncHandler(getLiveOverviewController));
router.get("/:id/leaderboard", asyncHandler(getLeaderboardController));
router.get("/:id/chat", asyncHandler(getChatController));
router.get("/:id/predictions/me", authMiddleware, asyncHandler(getUserPredictionsController));

router.post("/:id/predictions", authMiddleware, asyncHandler(postPredictionController));
router.post("/:id/chat", authMiddleware, asyncHandler(postChatController));
router.post("/:id/ask", asyncHandler(askMatchController));
router.post("/:id/simulate", authMiddleware, authorize("admin"), asyncHandler(simulateBallController));

export default router;

