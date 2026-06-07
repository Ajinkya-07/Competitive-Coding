"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.listMatchHistory = listMatchHistory;
exports.listTournamentHistory = listTournamentHistory;
const mongoose_1 = __importDefault(require("mongoose"));
const Match_1 = require("../models/Match");
const Team_1 = require("../models/Team");
const Tournament_1 = require("../models/Tournament");
const errorHandler_1 = require("../middleware/errorHandler");
async function listMatchHistory(req, res) {
    if (!req.userId)
        throw new errorHandler_1.AppError("Unauthorized", 401);
    const teams = await Team_1.Team.find({ members: new mongoose_1.default.Types.ObjectId(req.userId) })
        .select("_id")
        .lean();
    const teamIds = teams.map((t) => t._id);
    if (teamIds.length === 0)
        return res.json([]);
    const matches = await Match_1.Match.find({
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
async function listTournamentHistory(req, res) {
    if (!req.userId)
        throw new errorHandler_1.AppError("Unauthorized", 401);
    const teams = await Team_1.Team.find({ members: new mongoose_1.default.Types.ObjectId(req.userId) })
        .select("_id")
        .lean();
    const teamIds = teams.map((t) => t._id);
    if (teamIds.length === 0)
        return res.json([]);
    const tournaments = await Tournament_1.Tournament.find({ teams: { $in: teamIds } })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean();
    return res.json(tournaments);
}
