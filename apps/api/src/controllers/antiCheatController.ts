import type { Response } from "express";
import { z } from "zod";
import mongoose from "mongoose";
import { Violation } from "../models/Violation";
import { Match } from "../models/Match";
import { Team } from "../models/Team";
import type { AuthRequest } from "../middleware/auth";
import { AppError } from "../middleware/errorHandler";
import { isValidObjectId } from "../utils/validate";
import { logger } from "../config/logger";
import { getSocketServer } from "../sockets/socketStore";

const violationSchema = z.object({
    matchId: z.string(),
    teamId: z.string(),
    type: z.enum([
        "tab_switch",
        "window_blur",
        "fullscreen_exit",
        "copy_attempt",
        "paste_external",
        "right_click",
        "multi_tab",
        "auto_submit"
    ]),
    details: z.string().max(500).optional()
});

export async function logViolation(req: AuthRequest, res: Response) {
    if (!req.userId) {
        throw new AppError("Unauthorized", 401);
    }

    const parsed = violationSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new AppError("Invalid violation data", 400);
    }

    if (!isValidObjectId(parsed.data.matchId) || !isValidObjectId(parsed.data.teamId)) {
        throw new AppError("Invalid ID format", 400);
    }

    // Verify match exists and is live
    const match = await Match.findById(parsed.data.matchId).select("status teamA teamB").lean();
    if (!match) {
        throw new AppError("Match not found", 404);
    }

    if (match.status !== "live") {
        throw new AppError("Match is not live", 400);
    }

    // Verify user is part of the team in this match
    const teamIds = [match.teamA.toString(), match.teamB.toString()];
    if (!teamIds.includes(parsed.data.teamId)) {
        throw new AppError("Team is not part of this match", 403);
    }

    const team = await Team.findOne({ _id: parsed.data.teamId, members: req.userId })
        .select("_id")
        .lean();
    if (!team) {
        throw new AppError("Not a member of this team", 403);
    }

    // Upsert: increment count for same match+user+type combo
    const violation = await Violation.findOneAndUpdate(
        {
            match: parsed.data.matchId,
            user: req.userId,
            type: parsed.data.type
        },
        {
            $inc: { count: 1 },
            $set: {
                team: parsed.data.teamId,
                details: parsed.data.details ?? ""
            },
            $setOnInsert: {
                match: parsed.data.matchId,
                user: req.userId,
                type: parsed.data.type
            }
        },
        { upsert: true, new: true, lean: true }
    );

    // Get total violation count for this user in this match
    const totalViolations = await Violation.aggregate([
        { $match: { match: new mongoose.Types.ObjectId(parsed.data.matchId), user: new mongoose.Types.ObjectId(req.userId!) } },
        { $group: { _id: null, total: { $sum: "$count" } } }
    ]);

    const totalCount = totalViolations[0]?.total ?? 0;

    logger.info("Violation logged", {
        matchId: parsed.data.matchId,
        userId: req.userId,
        type: parsed.data.type,
        totalViolations: totalCount
    });

    // Emit real-time violation event to match room (for admin dashboard)
    try {
        const io = getSocketServer();
        io.to(`match:${parsed.data.matchId}`).emit("match:violation", {
            matchId: parsed.data.matchId,
            userId: req.userId,
            type: parsed.data.type,
            count: violation?.count ?? 1,
            totalViolations: totalCount
        });
    } catch {
        // Socket may not be initialized in tests
    }

    return res.status(200).json({
        violation,
        totalViolations: totalCount,
        warningThreshold: 3,
        autoSubmitThreshold: 5
    });
}

export async function getMatchViolations(req: AuthRequest, res: Response) {
    if (!req.userId) {
        throw new AppError("Unauthorized", 401);
    }

    if (!isValidObjectId(req.params.matchId)) {
        throw new AppError("Invalid match ID", 400);
    }

    // Admin only
    if (req.user?.role !== "admin") {
        throw new AppError("Admin access required", 403);
    }

    const violations = await Violation.find({ match: req.params.matchId })
        .populate("user", "username email")
        .populate("team", "name")
        .sort({ createdAt: -1 })
        .lean();

    return res.json(violations);
}

export async function getUserViolationCount(req: AuthRequest, res: Response) {
    if (!req.userId) {
        throw new AppError("Unauthorized", 401);
    }

    if (!isValidObjectId(req.params.matchId)) {
        throw new AppError("Invalid match ID", 400);
    }

    const totalViolations = await Violation.aggregate([
        {
            $match: {
                match: new mongoose.Types.ObjectId(req.params.matchId),
                user: new mongoose.Types.ObjectId(req.userId)
            }
        },
        { $group: { _id: null, total: { $sum: "$count" } } }
    ]);

    const totalCount = totalViolations[0]?.total ?? 0;

    return res.json({
        totalViolations: totalCount,
        warningThreshold: 3,
        autoSubmitThreshold: 5
    });
}
