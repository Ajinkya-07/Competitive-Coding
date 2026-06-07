import type { Response } from "express";
import { z } from "zod";
import { FriendRequest } from "../models/FriendRequest";
import { User } from "../models/User";
import { Notification } from "../models/Notification";
import { getSocketServer } from "../sockets/socketStore";
import type { AuthRequest } from "../middleware/auth";
import { AppError } from "../middleware/errorHandler";
import { isValidObjectId } from "../utils/validate";

const requestSchema = z.object({ toUserId: z.string() });

export async function sendFriendRequest(req: AuthRequest, res: Response) {
    const parsed = requestSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError("Invalid friend request payload", 400);
    if (!req.userId) throw new AppError("Unauthorized", 401);
    if (!isValidObjectId(parsed.data.toUserId)) throw new AppError("Invalid user ID", 400);
    if (req.userId === parsed.data.toUserId) throw new AppError("Cannot friend yourself", 400);

    const [fromUser, toUser] = await Promise.all([
        User.findById(req.userId).select("username friends"),
        User.findById(parsed.data.toUserId).select("friends")
    ]);
    if (!fromUser || !toUser) throw new AppError("User not found", 404);
    if (fromUser.friends.some((id) => id.toString() === toUser.id))
        throw new AppError("Already friends", 409);

    const existing = await FriendRequest.findOne({
        $or: [
            { from: fromUser.id, to: toUser.id, status: "pending" },
            { from: toUser.id, to: fromUser.id, status: "pending" }
        ]
    }).lean();
    if (existing) throw new AppError("Friend request already pending", 409);

    const friendRequest = await FriendRequest.create({ from: fromUser.id, to: toUser.id });
    const notification = await Notification.create({
        user: toUser.id,
        type: "friend_request",
        message: `${fromUser.username} sent you a friend request.`
    });

    const io = getSocketServer();
    io.to(`user:${toUser.id}`).emit("notification:new", notification);
    io.to(`user:${toUser.id}`).emit("friend:request", friendRequest);
    return res.status(201).json(friendRequest);
}

const respondSchema = z.object({ requestId: z.string() });

export async function acceptFriendRequest(req: AuthRequest, res: Response) {
    const parsed = respondSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError("Invalid request payload", 400);
    if (!req.userId) throw new AppError("Unauthorized", 401);
    if (!isValidObjectId(parsed.data.requestId)) throw new AppError("Invalid request ID", 400);

    const friendRequest = await FriendRequest.findById(parsed.data.requestId);
    if (!friendRequest || friendRequest.status !== "pending")
        throw new AppError("Friend request not found", 404);
    if (friendRequest.to.toString() !== req.userId)
        throw new AppError("Not allowed to accept", 403);

    friendRequest.status = "accepted";
    await friendRequest.save();

    await Promise.all([
        User.findByIdAndUpdate(friendRequest.from, { $addToSet: { friends: friendRequest.to } }),
        User.findByIdAndUpdate(friendRequest.to, { $addToSet: { friends: friendRequest.from } })
    ]);

    const notification = await Notification.create({
        user: friendRequest.from,
        type: "friend_accept",
        message: "Your friend request was accepted."
    });

    const io = getSocketServer();
    io.to(`user:${friendRequest.from}`).emit("notification:new", notification);
    io.to(`user:${friendRequest.from}`).emit("friend:accepted", friendRequest);
    return res.json(friendRequest);
}

export async function rejectFriendRequest(req: AuthRequest, res: Response) {
    const parsed = respondSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError("Invalid request payload", 400);
    if (!req.userId) throw new AppError("Unauthorized", 401);
    if (!isValidObjectId(parsed.data.requestId)) throw new AppError("Invalid request ID", 400);

    const friendRequest = await FriendRequest.findById(parsed.data.requestId);
    if (!friendRequest || friendRequest.status !== "pending")
        throw new AppError("Friend request not found", 404);
    if (friendRequest.to.toString() !== req.userId)
        throw new AppError("Not allowed to reject", 403);

    friendRequest.status = "rejected";
    await friendRequest.save();
    return res.json(friendRequest);
}

const removeSchema = z.object({ friendId: z.string() });

export async function removeFriend(req: AuthRequest, res: Response) {
    const parsed = removeSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError("Invalid removal payload", 400);
    if (!req.userId) throw new AppError("Unauthorized", 401);
    if (!isValidObjectId(parsed.data.friendId)) throw new AppError("Invalid friend ID", 400);

    await Promise.all([
        User.findByIdAndUpdate(req.userId, { $pull: { friends: parsed.data.friendId } }),
        User.findByIdAndUpdate(parsed.data.friendId, { $pull: { friends: req.userId } })
    ]);

    const notification = await Notification.create({
        user: parsed.data.friendId,
        type: "friend_removed",
        message: "A friend removed you from their list."
    });

    const io = getSocketServer();
    io.to(`user:${parsed.data.friendId}`).emit("notification:new", notification);
    io.to(`user:${parsed.data.friendId}`).emit("friend:removed", { userId: req.userId });
    return res.json({ success: true });
}

export async function listFriends(req: AuthRequest, res: Response) {
    if (!req.userId) throw new AppError("Unauthorized", 401);
    const user = await User.findById(req.userId)
        .populate("friends", "username email profileImage rank")
        .select("friends");
    if (!user) throw new AppError("User not found", 404);
    return res.json(user.friends);
}

export async function listFriendRequests(req: AuthRequest, res: Response) {
    if (!req.userId) throw new AppError("Unauthorized", 401);
    const requests = await FriendRequest.find({ to: req.userId, status: "pending" })
        .populate("from", "username email profileImage")
        .sort({ createdAt: -1 })
        .lean();
    return res.json(requests);
}
