import type { Response } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import type { AuthRequest } from "../middleware/auth";
import { Team } from "../models/Team";
import { User } from "../models/User";
import { AppError } from "../middleware/errorHandler";
import { isValidObjectId } from "../utils/validate";

const teamSchema = z.object({
    name: z.string().min(3).max(50),
    mode: z.enum(["solo", "duo"]),
    members: z.array(z.string()).optional()
});

export async function createTeam(req: AuthRequest, res: Response) {
    const parsed = teamSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError("Invalid team payload", 400);
    if (!req.userId) throw new AppError("Unauthorized", 401);

    const memberIds = parsed.data.members?.length
        ? Array.from(new Set(parsed.data.members))
        : [req.userId];

    if (!memberIds.includes(req.userId)) memberIds.push(req.userId);

    // Validate member IDs
    if (memberIds.some((id) => !isValidObjectId(id))) throw new AppError("Invalid member ID", 400);

    if (parsed.data.mode === "solo" && memberIds.length !== 1)
        throw new AppError("Solo teams must have exactly one member", 400);
    if (parsed.data.mode === "duo" && memberIds.length !== 2)
        throw new AppError("Duo teams must have exactly two members", 400);

    const existingMembers = await User.find({ _id: { $in: memberIds } }).select("_id").lean();
    if (existingMembers.length !== memberIds.length)
        throw new AppError("One or more members were not found", 404);

    const team = await Team.create({
        name: parsed.data.name,
        mode: parsed.data.mode,
        members: memberIds.map((id) => new mongoose.Types.ObjectId(id))
    });
    return res.status(201).json(team);
}

export async function listTeams(req: AuthRequest, res: Response) {
    if (!req.userId) throw new AppError("Unauthorized", 401);
    const teams = await Team.find({ members: new mongoose.Types.ObjectId(req.userId) })
        .sort({ createdAt: -1 })
        .lean();
    return res.json(teams);
}
