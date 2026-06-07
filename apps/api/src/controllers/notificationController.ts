import type { Response } from "express";
import { z } from "zod";
import type { AuthRequest } from "../middleware/auth";
import { Notification } from "../models/Notification";
import { AppError } from "../middleware/errorHandler";
import { isValidObjectId } from "../utils/validate";

export async function listNotifications(req: AuthRequest, res: Response) {
    if (!req.userId) throw new AppError("Unauthorized", 401);
    const notifications = await Notification.find({ user: req.userId })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean();
    return res.json(notifications);
}

const markSchema = z.object({ notificationId: z.string() });

export async function markNotificationRead(req: AuthRequest, res: Response) {
    const parsed = markSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError("Invalid notification payload", 400);
    if (!req.userId) throw new AppError("Unauthorized", 401);
    if (!isValidObjectId(parsed.data.notificationId)) throw new AppError("Invalid notification ID", 400);

    const notification = await Notification.findOneAndUpdate(
        { _id: parsed.data.notificationId, user: req.userId },
        { read: true },
        { new: true }
    );
    if (!notification) throw new AppError("Notification not found", 404);
    return res.json(notification);
}
