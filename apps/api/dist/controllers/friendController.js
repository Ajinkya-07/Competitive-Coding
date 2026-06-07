"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendFriendRequest = sendFriendRequest;
exports.acceptFriendRequest = acceptFriendRequest;
exports.rejectFriendRequest = rejectFriendRequest;
exports.removeFriend = removeFriend;
exports.listFriends = listFriends;
exports.listFriendRequests = listFriendRequests;
const zod_1 = require("zod");
const FriendRequest_1 = require("../models/FriendRequest");
const User_1 = require("../models/User");
const Notification_1 = require("../models/Notification");
const socketStore_1 = require("../sockets/socketStore");
const errorHandler_1 = require("../middleware/errorHandler");
const validate_1 = require("../utils/validate");
const requestSchema = zod_1.z.object({ toUserId: zod_1.z.string() });
async function sendFriendRequest(req, res) {
    const parsed = requestSchema.safeParse(req.body);
    if (!parsed.success)
        throw new errorHandler_1.AppError("Invalid friend request payload", 400);
    if (!req.userId)
        throw new errorHandler_1.AppError("Unauthorized", 401);
    if (!(0, validate_1.isValidObjectId)(parsed.data.toUserId))
        throw new errorHandler_1.AppError("Invalid user ID", 400);
    if (req.userId === parsed.data.toUserId)
        throw new errorHandler_1.AppError("Cannot friend yourself", 400);
    const [fromUser, toUser] = await Promise.all([
        User_1.User.findById(req.userId).select("username friends"),
        User_1.User.findById(parsed.data.toUserId).select("friends")
    ]);
    if (!fromUser || !toUser)
        throw new errorHandler_1.AppError("User not found", 404);
    if (fromUser.friends.some((id) => id.toString() === toUser.id))
        throw new errorHandler_1.AppError("Already friends", 409);
    const existing = await FriendRequest_1.FriendRequest.findOne({
        $or: [
            { from: fromUser.id, to: toUser.id, status: "pending" },
            { from: toUser.id, to: fromUser.id, status: "pending" }
        ]
    }).lean();
    if (existing)
        throw new errorHandler_1.AppError("Friend request already pending", 409);
    const friendRequest = await FriendRequest_1.FriendRequest.create({ from: fromUser.id, to: toUser.id });
    const notification = await Notification_1.Notification.create({
        user: toUser.id,
        type: "friend_request",
        message: `${fromUser.username} sent you a friend request.`
    });
    const io = (0, socketStore_1.getSocketServer)();
    io.to(`user:${toUser.id}`).emit("notification:new", notification);
    io.to(`user:${toUser.id}`).emit("friend:request", friendRequest);
    return res.status(201).json(friendRequest);
}
const respondSchema = zod_1.z.object({ requestId: zod_1.z.string() });
async function acceptFriendRequest(req, res) {
    const parsed = respondSchema.safeParse(req.body);
    if (!parsed.success)
        throw new errorHandler_1.AppError("Invalid request payload", 400);
    if (!req.userId)
        throw new errorHandler_1.AppError("Unauthorized", 401);
    if (!(0, validate_1.isValidObjectId)(parsed.data.requestId))
        throw new errorHandler_1.AppError("Invalid request ID", 400);
    const friendRequest = await FriendRequest_1.FriendRequest.findById(parsed.data.requestId);
    if (!friendRequest || friendRequest.status !== "pending")
        throw new errorHandler_1.AppError("Friend request not found", 404);
    if (friendRequest.to.toString() !== req.userId)
        throw new errorHandler_1.AppError("Not allowed to accept", 403);
    friendRequest.status = "accepted";
    await friendRequest.save();
    await Promise.all([
        User_1.User.findByIdAndUpdate(friendRequest.from, { $addToSet: { friends: friendRequest.to } }),
        User_1.User.findByIdAndUpdate(friendRequest.to, { $addToSet: { friends: friendRequest.from } })
    ]);
    const notification = await Notification_1.Notification.create({
        user: friendRequest.from,
        type: "friend_accept",
        message: "Your friend request was accepted."
    });
    const io = (0, socketStore_1.getSocketServer)();
    io.to(`user:${friendRequest.from}`).emit("notification:new", notification);
    io.to(`user:${friendRequest.from}`).emit("friend:accepted", friendRequest);
    return res.json(friendRequest);
}
async function rejectFriendRequest(req, res) {
    const parsed = respondSchema.safeParse(req.body);
    if (!parsed.success)
        throw new errorHandler_1.AppError("Invalid request payload", 400);
    if (!req.userId)
        throw new errorHandler_1.AppError("Unauthorized", 401);
    if (!(0, validate_1.isValidObjectId)(parsed.data.requestId))
        throw new errorHandler_1.AppError("Invalid request ID", 400);
    const friendRequest = await FriendRequest_1.FriendRequest.findById(parsed.data.requestId);
    if (!friendRequest || friendRequest.status !== "pending")
        throw new errorHandler_1.AppError("Friend request not found", 404);
    if (friendRequest.to.toString() !== req.userId)
        throw new errorHandler_1.AppError("Not allowed to reject", 403);
    friendRequest.status = "rejected";
    await friendRequest.save();
    return res.json(friendRequest);
}
const removeSchema = zod_1.z.object({ friendId: zod_1.z.string() });
async function removeFriend(req, res) {
    const parsed = removeSchema.safeParse(req.body);
    if (!parsed.success)
        throw new errorHandler_1.AppError("Invalid removal payload", 400);
    if (!req.userId)
        throw new errorHandler_1.AppError("Unauthorized", 401);
    if (!(0, validate_1.isValidObjectId)(parsed.data.friendId))
        throw new errorHandler_1.AppError("Invalid friend ID", 400);
    await Promise.all([
        User_1.User.findByIdAndUpdate(req.userId, { $pull: { friends: parsed.data.friendId } }),
        User_1.User.findByIdAndUpdate(parsed.data.friendId, { $pull: { friends: req.userId } })
    ]);
    const notification = await Notification_1.Notification.create({
        user: parsed.data.friendId,
        type: "friend_removed",
        message: "A friend removed you from their list."
    });
    const io = (0, socketStore_1.getSocketServer)();
    io.to(`user:${parsed.data.friendId}`).emit("notification:new", notification);
    io.to(`user:${parsed.data.friendId}`).emit("friend:removed", { userId: req.userId });
    return res.json({ success: true });
}
async function listFriends(req, res) {
    if (!req.userId)
        throw new errorHandler_1.AppError("Unauthorized", 401);
    const user = await User_1.User.findById(req.userId)
        .populate("friends", "username email profileImage rank")
        .select("friends");
    if (!user)
        throw new errorHandler_1.AppError("User not found", 404);
    return res.json(user.friends);
}
async function listFriendRequests(req, res) {
    if (!req.userId)
        throw new errorHandler_1.AppError("Unauthorized", 401);
    const requests = await FriendRequest_1.FriendRequest.find({ to: req.userId, status: "pending" })
        .populate("from", "username email profileImage")
        .sort({ createdAt: -1 })
        .lean();
    return res.json(requests);
}
