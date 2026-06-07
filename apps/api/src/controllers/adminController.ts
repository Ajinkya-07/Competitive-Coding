import type { Request, Response } from "express";
import { z } from "zod";
import { Tournament } from "../models/Tournament";
import { Question } from "../models/Question";
import { User } from "../models/User";
import { Match } from "../models/Match";
import { Team } from "../models/Team";
import { AppError } from "../middleware/errorHandler";
import { isValidObjectId } from "../utils/validate";

export async function listUsers(_req: Request, res: Response) {
    const users = await User.find()
        .select("username email rank wins losses role isBanned createdAt")
        .sort({ createdAt: -1 })
        .lean();
    return res.json(users);
}

const banSchema = z.object({
    isBanned: z.boolean()
});

export async function setUserBan(req: Request, res: Response) {
    if (!isValidObjectId(req.params.userId)) {
        throw new AppError("Invalid user ID", 400);
    }

    const parsed = banSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new AppError("Invalid ban payload", 400);
    }

    const user = await User.findByIdAndUpdate(
        req.params.userId,
        { isBanned: parsed.data.isBanned },
        { new: true }
    ).select("username email role isBanned");

    if (!user) {
        throw new AppError("User not found", 404);
    }

    return res.json(user);
}

const tournamentStatusSchema = z.object({
    status: z.enum(["draft", "open", "in_progress", "completed"])
});

export async function setTournamentStatus(req: Request, res: Response) {
    if (!isValidObjectId(req.params.tournamentId)) {
        throw new AppError("Invalid tournament ID", 400);
    }

    const parsed = tournamentStatusSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new AppError("Invalid status payload", 400);
    }

    const tournament = await Tournament.findByIdAndUpdate(
        req.params.tournamentId,
        { status: parsed.data.status },
        { new: true }
    );

    if (!tournament) {
        throw new AppError("Tournament not found", 404);
    }

    return res.json(tournament);
}

const questionSchema = z.object({
    title: z.string().min(3).max(200),
    description: z.string().min(10).max(10000),
    difficulty: z.enum(["easy", "medium", "hard"]),
    languages: z.array(z.string().min(1)).min(1).max(20),
    testCases: z
        .array(z.object({ input: z.string(), output: z.string() }))
        .min(1)
        .max(50)
});

export async function createQuestion(req: Request, res: Response) {
    const parsed = questionSchema.safeParse(req.body);
    if (!parsed.success) {
        const messages = parsed.error.issues.map((i) => i.message).join(", ");
        throw new AppError(`Invalid question payload: ${messages}`, 400);
    }

    const question = await Question.create(parsed.data);
    return res.status(201).json(question);
}

export async function listQuestions(_req: Request, res: Response) {
    const questions = await Question.find()
        .select("title difficulty languages createdAt")
        .sort({ createdAt: -1 })
        .lean();
    return res.json(questions);
}

export async function listTeams(_req: Request, res: Response) {
    const teams = await Team.find()
        .select("name mode members createdAt")
        .sort({ createdAt: -1 })
        .lean();
    return res.json(teams);
}

export async function listTournaments(_req: Request, res: Response) {
    const tournaments = await Tournament.find()
        .sort({ createdAt: -1 })
        .lean();
    return res.json(tournaments);
}

const matchSchema = z.object({
    tournamentId: z.string(),
    teamAId: z.string(),
    teamBId: z.string(),
    questionId: z.string(),
    round: z.number().int().min(1).optional()
});

export async function createMatch(req: Request, res: Response) {
    const parsed = matchSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new AppError("Invalid match payload", 400);
    }

    // Validate all ObjectIDs
    const ids = [parsed.data.tournamentId, parsed.data.teamAId, parsed.data.teamBId, parsed.data.questionId];
    if (ids.some((id) => !isValidObjectId(id))) {
        throw new AppError("One or more IDs are invalid", 400);
    }

    if (parsed.data.teamAId === parsed.data.teamBId) {
        throw new AppError("Teams must be different", 400);
    }

    const [tournament, teamA, teamB, question] = await Promise.all([
        Tournament.findById(parsed.data.tournamentId).lean(),
        Team.findById(parsed.data.teamAId).lean(),
        Team.findById(parsed.data.teamBId).lean(),
        Question.findById(parsed.data.questionId).lean()
    ]);

    if (!tournament) throw new AppError("Tournament not found", 404);
    if (!teamA || !teamB) throw new AppError("Team not found", 404);
    if (!question) throw new AppError("Question not found", 404);

    const match = await Match.create({
        tournament: tournament._id,
        round: parsed.data.round ?? 1,
        teamA: teamA._id,
        teamB: teamB._id,
        question: question._id,
        status: "pending"
    });

    return res.status(201).json(match);
}
