"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listNotifications = listNotifications;
exports.markNotificationRead = markNotificationRead;
const zod_1 = require("zod");
const Notification_1 = require("../models/Notification");
const errorHandler_1 = require("../middleware/errorHandler");
const validate_1 = require("../utils/validate");
async function listNotifications(req, res) {
    if (!req.userId)
        throw new errorHandler_1.AppError("Unauthorized", 401);
    const notifications = await Notification_1.Notification.find({ user: req.userId })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean();
    return res.json(notifications);
}
const markSchema = zod_1.z.object({ notificationId: zod_1.z.string() });
async function markNotificationRead(req, res) {
    const parsed = markSchema.safeParse(req.body);
    if (!parsed.success)
        throw new errorHandler_1.AppError("Invalid notification payload", 400);
    if (!req.userId)
        throw new errorHandler_1.AppError("Unauthorized", 401);
    if (!(0, validate_1.isValidObjectId)(parsed.data.notificationId))
        throw new errorHandler_1.AppError("Invalid notification ID", 400);
    const notification = await Notification_1.Notification.findOneAndUpdate({ _id: parsed.data.notificationId, user: req.userId }, { read: true }, { new: true });
    if (!notification)
        throw new errorHandler_1.AppError("Notification not found", 404);
    return res.json(notification);
}
