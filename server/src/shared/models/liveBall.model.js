import mongoose from "mongoose";

const liveBallSchema = new mongoose.Schema(
    {
        matchId: {
            type: String,
            required: true,
            index: true,
        },
        seq: {
            type: Number,
            required: true,
        },
        innings: {
            type: Number,
            required: true,
            default: 1,
        },
        over: {
            type: Number,
            required: true,
        },
        ballInOver: {
            type: Number,
            required: true,
        },
        legalBall: {
            type: Boolean,
            required: true,
            default: true,
        },
        runs: {
            type: Number,
            required: true,
            default: 0,
        },
        batsmanRuns: {
            type: Number,
            required: true,
            default: 0,
        },
        extras: {
            type: Number,
            required: true,
            default: 0,
        },
        extraType: {
            type: String,
            enum: ["NONE", "WIDE", "NO_BALL", "BYE", "LEG_BYE"],
            default: "NONE",
        },
        isWicket: {
            type: Boolean,
            required: true,
            default: false,
        },
        wicketType: {
            type: String,
            default: null,
        },
        batsman: {
            type: String,
            required: true,
        },
        nonStriker: {
            type: String,
            required: true,
        },
        bowler: {
            type: String,
            required: true,
        },
        commentary: {
            type: String,
            default: "",
        },
        scoreSnapshot: {
            runs: { type: Number, default: 0 },
            wickets: { type: Number, default: 0 },
            overs: { type: String, default: "0.0" },
            legalBalls: { type: Number, default: 0 },
            runRate: { type: String, default: "0.00" },
            target: { type: Number, default: null },
            requiredRunRate: { type: String, default: null },
            battingTeam: { type: String, default: "" },
            bowlingTeam: { type: String, default: "" },
        },
    },
    { timestamps: true }
);

liveBallSchema.index({ matchId: 1, seq: 1 }, { unique: true });

const LiveBall = mongoose.models.LiveBall || mongoose.model("LiveBall", liveBallSchema);
export default LiveBall;

