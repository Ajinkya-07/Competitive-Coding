"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listUsers = listUsers;
exports.setUserBan = setUserBan;
exports.setTournamentStatus = setTournamentStatus;
exports.createQuestion = createQuestion;
exports.listQuestions = listQuestions;
exports.listTeams = listTeams;
exports.listTournaments = listTournaments;
exports.createMatch = createMatch;
const zod_1 = require("zod");
const Tournament_1 = require("../models/Tournament");
const Question_1 = require("../models/Question");
const User_1 = require("../models/User");
const Match_1 = require("../models/Match");
const Team_1 = require("../models/Team");
const errorHandler_1 = require("../middleware/errorHandler");
const validate_1 = require("../utils/validate");
async function listUsers(_req, res) {
    const users = await User_1.User.find()
        .select("username email rank wins losses role isBanned createdAt")
        .sort({ createdAt: -1 })
        .lean();
    return res.json(users);
}
const banSchema = zod_1.z.object({
    isBanned: zod_1.z.boolean()
});
async function setUserBan(req, res) {
    if (!(0, validate_1.isValidObjectId)(req.params.userId)) {
        throw new errorHandler_1.AppError("Invalid user ID", 400);
    }
    const parsed = banSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new errorHandler_1.AppError("Invalid ban payload", 400);
    }
    const user = await User_1.User.findByIdAndUpdate(req.params.userId, { isBanned: parsed.data.isBanned }, { new: true }).select("username email role isBanned");
    if (!user) {
        throw new errorHandler_1.AppError("User not found", 404);
    }
    return res.json(user);
}
const tournamentStatusSchema = zod_1.z.object({
    status: zod_1.z.enum(["draft", "open", "in_progress", "completed"])
});
async function setTournamentStatus(req, res) {
    if (!(0, validate_1.isValidObjectId)(req.params.tournamentId)) {
        throw new errorHandler_1.AppError("Invalid tournament ID", 400);
    }
    const parsed = tournamentStatusSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new errorHandler_1.AppError("Invalid status payload", 400);
    }
    const tournament = await Tournament_1.Tournament.findByIdAndUpdate(req.params.tournamentId, { status: parsed.data.status }, { new: true });
    if (!tournament) {
        throw new errorHandler_1.AppError("Tournament not found", 404);
    }
    return res.json(tournament);
}
const questionSchema = zod_1.z.object({
    title: zod_1.z.string().min(3).max(200),
    description: zod_1.z.string().min(10).max(10000),
    difficulty: zod_1.z.enum(["easy", "medium", "hard"]),
    languages: zod_1.z.array(zod_1.z.string().min(1)).min(1).max(20),
    testCases: zod_1.z
        .array(zod_1.z.object({ input: zod_1.z.string(), output: zod_1.z.string() }))
        .min(1)
        .max(50)
});
async function createQuestion(req, res) {
    const parsed = questionSchema.safeParse(req.body);
    if (!parsed.success) {
        const messages = parsed.error.issues.map((i) => i.message).join(", ");
        throw new errorHandler_1.AppError(`Invalid question payload: ${messages}`, 400);
    }
    const question = await Question_1.Question.create(parsed.data);
    return res.status(201).json(question);
}
async function listQuestions(_req, res) {
    const questions = await Question_1.Question.find()
        .select("title difficulty languages createdAt")
        .sort({ createdAt: -1 })
        .lean();
    return res.json(questions);
}
async function listTeams(_req, res) {
    const teams = await Team_1.Team.find()
        .select("name mode members createdAt")
        .sort({ createdAt: -1 })
        .lean();
    return res.json(teams);
}
async function listTournaments(_req, res) {
    const tournaments = await Tournament_1.Tournament.find()
        .sort({ createdAt: -1 })
        .lean();
    return res.json(tournaments);
}
const matchSchema = zod_1.z.object({
    tournamentId: zod_1.z.string(),
    teamAId: zod_1.z.string(),
    teamBId: zod_1.z.string(),
    questionId: zod_1.z.string(),
    round: zod_1.z.number().int().min(1).optional()
});
async function createMatch(req, res) {
    const parsed = matchSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new errorHandler_1.AppError("Invalid match payload", 400);
    }
    // Validate all ObjectIDs
    const ids = [parsed.data.tournamentId, parsed.data.teamAId, parsed.data.teamBId, parsed.data.questionId];
    if (ids.some((id) => !(0, validate_1.isValidObjectId)(id))) {
        throw new errorHandler_1.AppError("One or more IDs are invalid", 400);
    }
    if (parsed.data.teamAId === parsed.data.teamBId) {
        throw new errorHandler_1.AppError("Teams must be different", 400);
    }
    const [tournament, teamA, teamB, question] = await Promise.all([
        Tournament_1.Tournament.findById(parsed.data.tournamentId).lean(),
        Team_1.Team.findById(parsed.data.teamAId).lean(),
        Team_1.Team.findById(parsed.data.teamBId).lean(),
        Question_1.Question.findById(parsed.data.questionId).lean()
    ]);
    if (!tournament)
        throw new errorHandler_1.AppError("Tournament not found", 404);
    if (!teamA || !teamB)
        throw new errorHandler_1.AppError("Team not found", 404);
    if (!question)
        throw new errorHandler_1.AppError("Question not found", 404);
    const match = await Match_1.Match.create({
        tournament: tournament._id,
        round: parsed.data.round ?? 1,
        teamA: teamA._id,
        teamB: teamB._id,
        question: question._id,
        status: "pending"
    });
    return res.status(201).json(match);
}
