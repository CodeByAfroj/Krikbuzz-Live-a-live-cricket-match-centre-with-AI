import mongoose from "mongoose";

const chatMessageSchema = new mongoose.Schema(
    {
        matchId: {
            type: String,
            required: true,
            index: true,
        },
        userId: {
            type: String,
            required: true,
        },
        userName: {
            type: String,
            required: true,
        },
        text: {
            type: String,
            required: true,
            trim: true,
            maxlength: 400,
        },
    },
    { timestamps: true }
);

chatMessageSchema.index({ matchId: 1, createdAt: -1 });

const ChatMessage = mongoose.models.ChatMessage || mongoose.model("ChatMessage", chatMessageSchema);
export default ChatMessage;

