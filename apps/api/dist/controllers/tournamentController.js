"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createTournament = createTournament;
exports.listTournaments = listTournaments;
exports.getTournamentById = getTournamentById;
exports.registerTeam = registerTeam;
exports.generateBracketForTournament = generateBracketForTournament;
exports.advanceTournament = advanceTournament;
exports.listTournamentMatches = listTournamentMatches;
const zod_1 = require("zod");
const mongoose_1 = __importDefault(require("mongoose"));
const Tournament_1 = require("../models/Tournament");
const Team_1 = require("../models/Team");
const Match_1 = require("../models/Match");
const bracketService_1 = require("../services/bracketService");
const errorHandler_1 = require("../middleware/errorHandler");
const validate_1 = require("../utils/validate");
const tournamentSchema = zod_1.z.object({
    name: zod_1.z.string().min(3).max(100),
    mode: zod_1.z.enum(["solo", "duo"]),
    startsAt: zod_1.z.string().optional()
});
async function createTournament(req, res) {
    const parsed = tournamentSchema.safeParse(req.body);
    if (!parsed.success)
        throw new errorHandler_1.AppError("Invalid tournament payload", 400);
    const tournament = await Tournament_1.Tournament.create({
        name: parsed.data.name,
        mode: parsed.data.mode,
        startsAt: parsed.data.startsAt ? new Date(parsed.data.startsAt) : undefined
    });
    return res.status(201).json(tournament);
}
async function listTournaments(_req, res) {
    const tournaments = await Tournament_1.Tournament.find().sort({ createdAt: -1 }).lean();
    return res.json(tournaments);
}
async function getTournamentById(req, res) {
    if (!(0, validate_1.isValidObjectId)(req.params.tournamentId)) {
        throw new errorHandler_1.AppError("Invalid tournament ID", 400);
    }
    const tournament = await Tournament_1.Tournament.findById(req.params.tournamentId).lean();
    if (!tournament) {
        throw new errorHandler_1.AppError("Tournament not found", 404);
    }
    return res.json(tournament);
}
const registerSchema = zod_1.z.object({ teamId: zod_1.z.string() });
async function registerTeam(req, res) {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success)
        throw new errorHandler_1.AppError("Invalid registration payload", 400);
    if (!req.userId)
        throw new errorHandler_1.AppError("Unauthorized", 401);
    if (!(0, validate_1.isValidObjectId)(req.params.tournamentId) || !(0, validate_1.isValidObjectId)(parsed.data.teamId))
        throw new errorHandler_1.AppError("Invalid ID format", 400);
    const tournament = await Tournament_1.Tournament.findById(req.params.tournamentId);
    if (!tournament)
        throw new errorHandler_1.AppError("Tournament not found", 404);
    if (tournament.status === "completed" || tournament.status === "in_progress")
        throw new errorHandler_1.AppError("Tournament is not open for registration", 400);
    const team = await Team_1.Team.findById(parsed.data.teamId);
    if (!team)
        throw new errorHandler_1.AppError("Team not found", 404);
    if (!team.members.some((id) => id.toString() === req.userId))
        throw new errorHandler_1.AppError("Not allowed to register this team", 403);
    if (team.mode !== tournament.mode)
        throw new errorHandler_1.AppError("Team mode does not match tournament mode", 400);
    if (tournament.teams.some((id) => id.toString() === team.id))
        throw new errorHandler_1.AppError("Team already registered", 409);
    if (tournament.teams.length >= 8)
        throw new errorHandler_1.AppError("Tournament is full", 400);
    tournament.teams.push(new mongoose_1.default.Types.ObjectId(team.id));
    tournament.status = "open";
    await tournament.save();
    return res.json(tournament);
}
const bracketSchema = zod_1.z.object({
    questionIds: zod_1.z.array(zod_1.z.string()).min(1),
    seed: zod_1.z.number().int().optional()
});
async function generateBracketForTournament(req, res) {
    if (!(0, validate_1.isValidObjectId)(req.params.tournamentId))
        throw new errorHandler_1.AppError("Invalid tournament ID", 400);
    const parsed = bracketSchema.safeParse(req.body);
    if (!parsed.success)
        throw new errorHandler_1.AppError("Invalid bracket payload", 400);
    const tournament = await Tournament_1.Tournament.findById(req.params.tournamentId);
    if (!tournament)
        throw new errorHandler_1.AppError("Tournament not found", 404);
    if (tournament.teams.length < 2)
        throw new errorHandler_1.AppError("Not enough teams", 400);
    const matches = await (0, bracketService_1.generateInitialBracket)({
        tournamentId: tournament.id,
        teamIds: tournament.teams,
        questionIds: parsed.data.questionIds.map((id) => new mongoose_1.default.Types.ObjectId(id)),
        seed: parsed.data.seed
    });
    return res.status(201).json(matches);
}
const advanceSchema = zod_1.z.object({ questionIds: zod_1.z.array(zod_1.z.string()).min(1) });
async function advanceTournament(req, res) {
    if (!(0, validate_1.isValidObjectId)(req.params.tournamentId))
        throw new errorHandler_1.AppError("Invalid tournament ID", 400);
    const parsed = advanceSchema.safeParse(req.body);
    if (!parsed.success)
        throw new errorHandler_1.AppError("Invalid advance payload", 400);
    const matches = await (0, bracketService_1.advanceTournamentRound)({
        tournamentId: req.params.tournamentId,
        questionIds: parsed.data.questionIds.map((id) => new mongoose_1.default.Types.ObjectId(id))
    });
    return res.json(matches);
}
async function listTournamentMatches(req, res) {
    if (!(0, validate_1.isValidObjectId)(req.params.tournamentId))
        throw new errorHandler_1.AppError("Invalid tournament ID", 400);
    const tournament = await Tournament_1.Tournament.findById(req.params.tournamentId).select("_id").lean();
    if (!tournament)
        throw new errorHandler_1.AppError("Tournament not found", 404);
    const matches = await Match_1.Match.find({ tournament: tournament._id })
        .populate("teamA", "name")
        .populate("teamB", "name")
        .sort({ round: 1, createdAt: 1 })
        .lean();
    return res.json(matches);
}
