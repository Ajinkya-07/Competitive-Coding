import mongoose, { Schema } from "mongoose";

export interface NotificationDocument extends mongoose.Document {
    user: mongoose.Types.ObjectId;
    type: string;
    message: string;
    read: boolean;
}

const notificationSchema = new Schema<NotificationDocument>(
    {
        user: { type: Schema.Types.ObjectId, ref: "User", required: true },
        type: { type: String, required: true },
        message: { type: String, required: true },
        read: { type: Boolean, default: false }
    },
    { timestamps: true }
);

// Index for user notification listing (sorted by date)
notificationSchema.index({ user: 1, createdAt: -1 });

export const Notification = mongoose.model<NotificationDocument>(
    "Notification",
    notificationSchema
);
