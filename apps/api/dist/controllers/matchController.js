"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.submitCode = submitCode;
exports.startMatch = startMatch;
exports.evaluateMatch = evaluateMatch;
exports.getMatch = getMatch;
exports.getMatchResult = getMatchResult;
const zod_1 = require("zod");
const Match_1 = require("../models/Match");
const Submission_1 = require("../models/Submission");
const Result_1 = require("../models/Result");
const Team_1 = require("../models/Team");
const aiJudgeService_1 = require("../services/aiJudgeService");
const socketStore_1 = require("../sockets/socketStore");
const errorHandler_1 = require("../middleware/errorHandler");
const validate_1 = require("../utils/validate");
const logger_1 = require("../config/logger");
const submitSchema = zod_1.z.object({
    matchId: zod_1.z.string(),
    teamId: zod_1.z.string(),
    language: zod_1.z.string().min(1).max(30),
    code: zod_1.z.string().min(1).max(50000)
});
async function submitCode(req, res) {
    const parsed = submitSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new errorHandler_1.AppError("Invalid submission data", 400);
    }
    if (!req.userId) {
        throw new errorHandler_1.AppError("Unauthorized", 401);
    }
    if (!(0, validate_1.isValidObjectId)(parsed.data.matchId) || !(0, validate_1.isValidObjectId)(parsed.data.teamId)) {
        throw new errorHandler_1.AppError("Invalid ID format", 400);
    }
    const match = await Match_1.Match.findById(parsed.data.matchId);
    if (!match) {
        throw new errorHandler_1.AppError("Match not found", 404);
    }
    if (match.status !== "live") {
        throw new errorHandler_1.AppError("Match is not live", 400);
    }
    if (match.endsAt && Date.now() > match.endsAt.getTime()) {
        throw new errorHandler_1.AppError("Match has ended", 400);
    }
    const teamIds = [match.teamA.toString(), match.teamB.toString()];
    if (!teamIds.includes(parsed.data.teamId)) {
        throw new errorHandler_1.AppError("Team is not part of this match", 403);
    }
    const team = await Team_1.Team.findOne({ _id: parsed.data.teamId, members: req.userId })
        .select("_id")
        .lean();
    if (!team) {
        throw new errorHandler_1.AppError("Not allowed to submit for this team", 403);
    }
    const submission = await Submission_1.Submission.create({
        match: parsed.data.matchId,
        team: parsed.data.teamId,
        language: parsed.data.language,
        code: parsed.data.code
    });
    const io = (0, socketStore_1.getSocketServer)();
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
const startSchema = zod_1.z.object({
    durationMs: zod_1.z.number().int().min(60000).max(30 * 60000).optional()
});
async function startMatch(req, res) {
    if (!(0, validate_1.isValidObjectId)(req.params.matchId)) {
        throw new errorHandler_1.AppError("Invalid match ID", 400);
    }
    const parsed = startSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new errorHandler_1.AppError("Invalid start payload", 400);
    }
    const match = await Match_1.Match.findById(req.params.matchId);
    if (!match) {
        throw new errorHandler_1.AppError("Match not found", 404);
    }
    if (match.status === "completed") {
        throw new errorHandler_1.AppError("Match is already completed", 400);
    }
    if (match.status === "live") {
        throw new errorHandler_1.AppError("Match is already live", 400);
    }
    const durationMs = parsed.data.durationMs ?? 5 * 60000;
    const startsAt = new Date();
    const endsAt = new Date(startsAt.getTime() + durationMs);
    match.status = "live";
    match.startsAt = startsAt;
    match.endsAt = endsAt;
    await match.save();
    const io = (0, socketStore_1.getSocketServer)();
    io.to(`match:${match.id}`).emit("match:started", {
        matchId: match.id,
        startsAt,
        endsAt
    });
    logger_1.logger.info("Match started", { matchId: match.id, durationMs });
    return res.json(match);
}
async function evaluateMatch(req, res) {
    if (!(0, validate_1.isValidObjectId)(req.params.matchId)) {
        throw new errorHandler_1.AppError("Invalid match ID", 400);
    }
    const { matchId } = req.params;
    const match = await Match_1.Match.findById(matchId);
    if (!match) {
        throw new errorHandler_1.AppError("Match not found", 404);
    }
    if (match.status !== "live") {
        throw new errorHandler_1.AppError("Match is not live", 400);
    }
    // Check for existing result to prevent duplicate evaluation
    const existing = await Result_1.Result.findOne({ match: match.id }).sort({ createdAt: -1 }).lean();
    if (existing) {
        return res.json({ result: existing, ai: null, cached: true });
    }
    const [teamASub, teamBSub] = await Promise.all([
        Submission_1.Submission.findOne({ match: matchId, team: match.teamA }).sort({ createdAt: -1 }),
        Submission_1.Submission.findOne({ match: matchId, team: match.teamB }).sort({ createdAt: -1 })
    ]);
    if (!teamASub || !teamBSub) {
        throw new errorHandler_1.AppError("Both teams must have submitted code before evaluation", 400);
    }
    logger_1.logger.info("Running AI judge evaluation", { matchId });
    const result = await (0, aiJudgeService_1.runAiJudge)(teamASub.code, teamBSub.code, teamASub.language);
    const winnerTeam = result.winner === "teamA"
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
    const stored = await Result_1.Result.create({
        match: match.id,
        winner: winnerTeam ?? match.teamA, // Default to teamA for tie
        report: result.explanation,
        scores: [
            { team: match.teamA, score: result.scores.teamA },
            { team: match.teamB, score: result.scores.teamB }
        ]
    });
    const io = (0, socketStore_1.getSocketServer)();
    io.to(`match:${match.id}`).emit("match:completed", {
        matchId: match.id,
        result: stored
    });
    logger_1.logger.info("Match evaluation complete", {
        matchId: match.id,
        winner: result.winner
    });
    return res.json({ result: stored, ai: result, cached: false });
}
async function getMatch(req, res) {
    if (!req.userId) {
        throw new errorHandler_1.AppError("Unauthorized", 401);
    }
    if (!(0, validate_1.isValidObjectId)(req.params.matchId)) {
        throw new errorHandler_1.AppError("Invalid match ID", 400);
    }
    const match = await Match_1.Match.findById(req.params.matchId)
        .populate("teamA", "name")
        .populate("teamB", "name")
        .populate("tournament", "name")
        .populate("question", "title description difficulty testCases");
    if (!match) {
        throw new errorHandler_1.AppError("Match not found", 404);
    }
    const isAdmin = req.user?.role === "admin";
    let viewerTeamId = null;
    if (!isAdmin) {
        const team = await Team_1.Team.findOne({
            _id: { $in: [match.teamA, match.teamB] },
            members: req.userId
        })
            .select("_id")
            .lean();
        if (!team) {
            throw new errorHandler_1.AppError("Not authorized to view this match", 403);
        }
        viewerTeamId = team._id.toString();
    }
    const raw = match.toObject();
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
async function getMatchResult(req, res) {
    if (!req.userId) {
        throw new errorHandler_1.AppError("Unauthorized", 401);
    }
    if (!(0, validate_1.isValidObjectId)(req.params.matchId)) {
        throw new errorHandler_1.AppError("Invalid match ID", 400);
    }
    const match = await Match_1.Match.findById(req.params.matchId).lean();
    if (!match) {
        throw new errorHandler_1.AppError("Match not found", 404);
    }
    const isAdmin = req.user?.role === "admin";
    if (!isAdmin) {
        const team = await Team_1.Team.findOne({
            _id: { $in: [match.teamA, match.teamB] },
            members: req.userId
        })
            .select("_id")
            .lean();
        if (!team) {
            throw new errorHandler_1.AppError("Not authorized to view this result", 403);
        }
    }
    const result = await Result_1.Result.findOne({ match: req.params.matchId })
        .sort({ createdAt: -1 })
        .lean();
    if (!result) {
        throw new errorHandler_1.AppError("Result not found", 404);
    }
    return res.json(result);
}
