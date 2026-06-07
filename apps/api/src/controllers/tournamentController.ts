import type { Request, Response } from "express";
import { z } from "zod";
import mongoose from "mongoose";
import { Tournament } from "../models/Tournament";
import { Team } from "../models/Team";
import { Match } from "../models/Match";
import { generateInitialBracket, advanceTournamentRound } from "../services/bracketService";
import type { AuthRequest } from "../middleware/auth";
import { AppError } from "../middleware/errorHandler";
import { isValidObjectId } from "../utils/validate";

const tournamentSchema = z.object({
    name: z.string().min(3).max(100),
    mode: z.enum(["solo", "duo"]),
    startsAt: z.string().optional()
});

export async function createTournament(req: Request, res: Response) {
    const parsed = tournamentSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError("Invalid tournament payload", 400);
    const tournament = await Tournament.create({
        name: parsed.data.name,
        mode: parsed.data.mode,
        startsAt: parsed.data.startsAt ? new Date(parsed.data.startsAt) : undefined
    });
    return res.status(201).json(tournament);
}

export async function listTournaments(_req: Request, res: Response) {
    const tournaments = await Tournament.find().sort({ createdAt: -1 }).lean();
    return res.json(tournaments);
}

export async function getTournamentById(req: Request, res: Response) {
    if (!isValidObjectId(req.params.tournamentId)) {
        throw new AppError("Invalid tournament ID", 400);
    }

    const tournament = await Tournament.findById(req.params.tournamentId).lean();
    if (!tournament) {
        throw new AppError("Tournament not found", 404);
    }

    return res.json(tournament);
}

const registerSchema = z.object({ teamId: z.string() });

export async function registerTeam(req: AuthRequest, res: Response) {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError("Invalid registration payload", 400);
    if (!req.userId) throw new AppError("Unauthorized", 401);
    if (!isValidObjectId(req.params.tournamentId) || !isValidObjectId(parsed.data.teamId))
        throw new AppError("Invalid ID format", 400);

    const tournament = await Tournament.findById(req.params.tournamentId);
    if (!tournament) throw new AppError("Tournament not found", 404);
    if (tournament.status === "completed" || tournament.status === "in_progress")
        throw new AppError("Tournament is not open for registration", 400);

    const team = await Team.findById(parsed.data.teamId);
    if (!team) throw new AppError("Team not found", 404);
    if (!team.members.some((id) => id.toString() === req.userId))
        throw new AppError("Not allowed to register this team", 403);
    if (team.mode !== tournament.mode)
        throw new AppError("Team mode does not match tournament mode", 400);
    if (tournament.teams.some((id) => id.toString() === team.id))
        throw new AppError("Team already registered", 409);
    if (tournament.teams.length >= 8)
        throw new AppError("Tournament is full", 400);

    tournament.teams.push(new mongoose.Types.ObjectId(team.id));
    tournament.status = "open";
    await tournament.save();
    return res.json(tournament);
}

const bracketSchema = z.object({
    questionIds: z.array(z.string()).min(1),
    seed: z.number().int().optional()
});

export async function generateBracketForTournament(req: Request, res: Response) {
    if (!isValidObjectId(req.params.tournamentId)) throw new AppError("Invalid tournament ID", 400);
    const parsed = bracketSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError("Invalid bracket payload", 400);

    const tournament = await Tournament.findById(req.params.tournamentId);
    if (!tournament) throw new AppError("Tournament not found", 404);
    if (tournament.teams.length < 2) throw new AppError("Not enough teams", 400);

    const matches = await generateInitialBracket({
        tournamentId: tournament.id,
        teamIds: tournament.teams,
        questionIds: parsed.data.questionIds.map((id) => new mongoose.Types.ObjectId(id)),
        seed: parsed.data.seed
    });
    return res.status(201).json(matches);
}

const advanceSchema = z.object({ questionIds: z.array(z.string()).min(1) });

export async function advanceTournament(req: Request, res: Response) {
    if (!isValidObjectId(req.params.tournamentId)) throw new AppError("Invalid tournament ID", 400);
    const parsed = advanceSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError("Invalid advance payload", 400);

    const matches = await advanceTournamentRound({
        tournamentId: req.params.tournamentId,
        questionIds: parsed.data.questionIds.map((id) => new mongoose.Types.ObjectId(id))
    });
    return res.json(matches);
}

export async function listTournamentMatches(req: Request, res: Response) {
    if (!isValidObjectId(req.params.tournamentId)) throw new AppError("Invalid tournament ID", 400);
    const tournament = await Tournament.findById(req.params.tournamentId).select("_id").lean();
    if (!tournament) throw new AppError("Tournament not found", 404);

    const matches = await Match.find({ tournament: tournament._id })
        .populate("teamA", "name")
        .populate("teamB", "name")
        .sort({ round: 1, createdAt: 1 })
        .lean();
    return res.json(matches);
}
