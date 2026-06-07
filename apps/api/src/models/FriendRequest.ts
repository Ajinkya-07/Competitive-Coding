import mongoose, { Schema } from "mongoose";

export interface FriendRequestDocument extends mongoose.Document {
    from: mongoose.Types.ObjectId;
    to: mongoose.Types.ObjectId;
    status: "pending" | "accepted" | "rejected";
}

const friendRequestSchema = new Schema<FriendRequestDocument>(
    {
        from: { type: Schema.Types.ObjectId, ref: "User", required: true },
        to: { type: Schema.Types.ObjectId, ref: "User", required: true },
        status: { type: String, enum: ["pending", "accepted", "rejected"], default: "pending" }
    },
    { timestamps: true }
);

// Index for looking up pending requests for a user
friendRequestSchema.index({ to: 1, status: 1 });
// Index for checking existing requests between two users
friendRequestSchema.index({ from: 1, to: 1 });

export const FriendRequest = mongoose.model<FriendRequestDocument>(
    "FriendRequest",
    friendRequestSchema
);
