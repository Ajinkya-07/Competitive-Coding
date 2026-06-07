import type { Response } from "express";
import { z } from "zod";
import { Match } from "../models/Match";
import { Submission } from "../models/Submission";
import { Result } from "../models/Result";
import { Question } from "../models/Question";
import { Team } from "../models/Team";
import { runAiJudge } from "../services/aiJudgeService";
import { getSocketServer } from "../sockets/socketStore";
import { startTimerForMatch } from "../sockets";
import type { AuthRequest } from "../middleware/auth";
import { AppError } from "../middleware/errorHandler";
import { isValidObjectId } from "../utils/validate";
import { logger } from "../config/logger";

const submitSchema = z.object({
    matchId: z.string(),
    teamId: z.string(),
    language: z.string().min(1).max(30),
    code: z.string().min(1).max(50000)
});

export async function submitCode(req: AuthRequest, res: Response) {
    const parsed = submitSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new AppError("Invalid submission data", 400);
    }

    if (!req.userId) {
        throw new AppError("Unauthorized", 401);
    }

    if (!isValidObjectId(parsed.data.matchId) || !isValidObjectId(parsed.data.teamId)) {
        throw new AppError("Invalid ID format", 400);
    }

    const match = await Match.findById(parsed.data.matchId);
    if (!match) {
        throw new AppError("Match not found", 404);
    }

    if (match.status !== "live") {
        throw new AppError("Match is not live", 400);
    }

    if (match.endsAt && Date.now() > match.endsAt.getTime()) {
        throw new AppError("Match has ended", 400);
    }

    const teamIds = [match.teamA.toString(), match.teamB.toString()];
    if (!teamIds.includes(parsed.data.teamId)) {
        throw new AppError("Team is not part of this match", 403);
    }

    const team = await Team.findOne({ _id: parsed.data.teamId, members: req.userId })
        .select("_id")
        .lean();
    if (!team) {
        throw new AppError("Not allowed to submit for this team", 403);
    }

    const submission = await Submission.create({
        match: parsed.data.matchId,
        team: parsed.data.teamId,
        language: parsed.data.language,
        code: parsed.data.code
    });

    const io = getSocketServer();
    io.to(`match:${parsed.data.matchId}`).emit("match:submission", {
        _id: submission._id,
        match: submission.match,
        team: submission.team,
        language: submission.language,
        createdAt: submission.createdAt
        // NOTE: Do not emit code to prevent leaking to opponents
    });

    return res.status(201).json(submission);
}

const startSchema = z.object({
    durationMs: z.number().int().min(60_000).max(30 * 60_000).optional()
});

export async function startMatch(req: AuthRequest, res: Response) {
    if (!isValidObjectId(req.params.matchId)) {
        throw new AppError("Invalid match ID", 400);
    }

    const parsed = startSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new AppError("Invalid start payload", 400);
    }

    const match = await Match.findById(req.params.matchId);
    if (!match) {
        throw new AppError("Match not found", 404);
    }

    if (match.status === "completed") {
        throw new AppError("Match is already completed", 400);
    }

    if (match.status === "live") {
        throw new AppError("Match is already live", 400);
    }

    const durationMs = parsed.data.durationMs ?? 5 * 60_000;
    const startsAt = new Date();
    const endsAt = new Date(startsAt.getTime() + durationMs);

    match.status = "live";
    match.startsAt = startsAt;
    match.endsAt = endsAt;
    await match.save();

    const io = getSocketServer();
    io.to(`match:${match.id}`).emit("match:started", {
        matchId: match.id,
        startsAt,
        endsAt
    });

    // Start server-side timer that emits match:timer:end when time expires
    startTimerForMatch(io, match.id, endsAt.getTime());

    // Emit match:timer so all connected clients sync immediately
    io.to(`match:${match.id}`).emit("match:timer", {
        matchId: match.id,
        endsAt: endsAt.getTime()
    });

    logger.info("Match started", { matchId: match.id, durationMs });

    return res.json(match);
}

export async function evaluateMatch(req: AuthRequest, res: Response) {
    if (!isValidObjectId(req.params.matchId)) {
        throw new AppError("Invalid match ID", 400);
    }

    const { matchId } = req.params;
    const match = await Match.findById(matchId);
    if (!match) {
        throw new AppError("Match not found", 404);
    }

    if (match.status !== "live") {
        throw new AppError("Match is not live", 400);
    }

    // Check for existing result to prevent duplicate evaluation
    const existing = await Result.findOne({ match: match.id }).sort({ createdAt: -1 }).lean();
    if (existing) {
        return res.json({ result: existing, ai: null, cached: true });
    }

    const [teamASub, teamBSub, question] = await Promise.all([
        Submission.findOne({ match: matchId, team: match.teamA }).sort({ createdAt: -1 }),
        Submission.findOne({ match: matchId, team: match.teamB }).sort({ createdAt: -1 }),
        Question.findById(match.question).lean()
    ]);

    if (!teamASub || !teamBSub) {
        throw new AppError("Both teams must have submitted code before evaluation", 400);
    }

    logger.info("Running AI judge evaluation", { matchId });

    // Pass problem context to AI for correctness evaluation
    const problemContext = question
        ? { title: question.title, description: question.description, testCases: question.testCases }
        : null;

    const result = await runAiJudge(teamASub.code, teamBSub.code, teamASub.language, problemContext);

    const isTie = result.winner === "tie";
    const winnerTeam =
        result.winner === "teamA"
            ? match.teamA
            : result.winner === "teamB"
              ? match.teamB
              : null;

    // Always complete the match after evaluation
    match.status = "completed";
    if (winnerTeam) {
        match.winner = winnerTeam;
    }
    await match.save();

    const stored = await Result.create({
        match: match.id,
        winner: winnerTeam,
        isTie,
        report: result.explanation,
        scores: [
            { team: match.teamA, score: result.scores.teamA },
            { team: match.teamB, score: result.scores.teamB }
        ]
    });

    const io = getSocketServer();
    io.to(`match:${match.id}`).emit("match:completed", {
        matchId: match.id,
        result: stored
    });

    logger.info("Match evaluation complete", {
        matchId: match.id,
        winner: result.winner,
        isTie
    });

    return res.json({ result: stored, ai: result, cached: false });
}

export async function getMatch(req: AuthRequest, res: Response) {
    if (!req.userId) {
        throw new AppError("Unauthorized", 401);
    }

    if (!isValidObjectId(req.params.matchId)) {
        throw new AppError("Invalid match ID", 400);
    }

    const match = await Match.findById(req.params.matchId)
        .populate("teamA", "name")
        .populate("teamB", "name")
        .populate("tournament", "name")
        .populate("question", "title description difficulty testCases");

    if (!match) {
        throw new AppError("Match not found", 404);
    }

    const isAdmin = req.user?.role === "admin";
    let viewerTeamId: string | null = null;

    if (!isAdmin) {
        const team = await Team.findOne({
            _id: { $in: [match.teamA, match.teamB] },
            members: req.userId
        })
            .select("_id")
            .lean();

        if (!team) {
            throw new AppError("Not authorized to view this match", 403);
        }

        viewerTeamId = team._id.toString();
    }

    const raw = match.toObject() as any;
    const payload = {
        ...raw,
        tournament: raw.tournament
            ? {
                  _id: raw.tournament._id?.toString?.() ?? raw.tournament._id,
                  name: raw.tournament.name
              }
            : undefined,
        viewerTeamId
    };

    return res.json(payload);
}

export async function getMatchResult(req: AuthRequest, res: Response) {
    if (!req.userId) {
        throw new AppError("Unauthorized", 401);
    }

    if (!isValidObjectId(req.params.matchId)) {
        throw new AppError("Invalid match ID", 400);
    }

    const match = await Match.findById(req.params.matchId).lean();
    if (!match) {
        throw new AppError("Match not found", 404);
    }

    const isAdmin = req.user?.role === "admin";
    if (!isAdmin) {
        const team = await Team.findOne({
            _id: { $in: [match.teamA, match.teamB] },
            members: req.userId
        })
            .select("_id")
            .lean();

        if (!team) {
            throw new AppError("Not authorized to view this result", 403);
        }
    }

    const result = await Result.findOne({ match: req.params.matchId })
        .sort({ createdAt: -1 })
        .lean();

    if (!result) {
        throw new AppError("Result not found", 404);
    }

    return res.json(result);
}
