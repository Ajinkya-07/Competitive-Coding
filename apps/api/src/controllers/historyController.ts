import type { Response } from "express";
import mongoose from "mongoose";
import { Match } from "../models/Match";
import { Team } from "../models/Team";
import { Tournament } from "../models/Tournament";
import type { AuthRequest } from "../middleware/auth";
import { AppError } from "../middleware/errorHandler";

export async function listMatchHistory(req: AuthRequest, res: Response) {
    if (!req.userId) throw new AppError("Unauthorized", 401);

    const teams = await Team.find({ members: new mongoose.Types.ObjectId(req.userId) })
        .select("_id")
        .lean();
    const teamIds = teams.map((t) => t._id);

    if (teamIds.length === 0) return res.json([]);

    const matches = await Match.find({
        $or: [{ teamA: { $in: teamIds } }, { teamB: { $in: teamIds } }]
    })
        .populate("teamA", "name")
        .populate("teamB", "name")
        .populate("tournament", "name")
        .sort({ createdAt: -1 })
        .limit(50)
        .lean();
    return res.json(matches);
}

export async function listTournamentHistory(req: AuthRequest, res: Response) {
    if (!req.userId) throw new AppError("Unauthorized", 401);

    const teams = await Team.find({ members: new mongoose.Types.ObjectId(req.userId) })
        .select("_id")
        .lean();
    const teamIds = teams.map((t) => t._id);

    if (teamIds.length === 0) return res.json([]);

    const tournaments = await Tournament.find({ teams: { $in: teamIds } })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean();
    return res.json(tournaments);
}
