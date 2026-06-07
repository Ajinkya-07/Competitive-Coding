"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.logViolation = logViolation;
exports.getMatchViolations = getMatchViolations;
exports.getUserViolationCount = getUserViolationCount;
const zod_1 = require("zod");
const mongoose_1 = __importDefault(require("mongoose"));
const Violation_1 = require("../models/Violation");
const Match_1 = require("../models/Match");
const Team_1 = require("../models/Team");
const errorHandler_1 = require("../middleware/errorHandler");
const validate_1 = require("../utils/validate");
const logger_1 = require("../config/logger");
const violationSchema = zod_1.z.object({
    matchId: zod_1.z.string(),
    teamId: zod_1.z.string(),
    type: zod_1.z.enum([
        "tab_switch",
        "window_blur",
        "fullscreen_exit",
        "copy_attempt",
        "paste_external",
        "right_click",
        "multi_tab",
        "auto_submit"
    ]),
    details: zod_1.z.string().max(500).optional()
});
async function logViolation(req, res) {
    if (!req.userId) {
        throw new errorHandler_1.AppError("Unauthorized", 401);
    }
    const parsed = violationSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new errorHandler_1.AppError("Invalid violation data", 400);
    }
    if (!(0, validate_1.isValidObjectId)(parsed.data.matchId) || !(0, validate_1.isValidObjectId)(parsed.data.teamId)) {
        throw new errorHandler_1.AppError("Invalid ID format", 400);
    }
    // Verify match exists and is live
    const match = await Match_1.Match.findById(parsed.data.matchId).select("status teamA teamB").lean();
    if (!match) {
        throw new errorHandler_1.AppError("Match not found", 404);
    }
    if (match.status !== "live") {
        throw new errorHandler_1.AppError("Match is not live", 400);
    }
    // Verify user is part of the team in this match
    const teamIds = [match.teamA.toString(), match.teamB.toString()];
    if (!teamIds.includes(parsed.data.teamId)) {
        throw new errorHandler_1.AppError("Team is not part of this match", 403);
    }
    const team = await Team_1.Team.findOne({ _id: parsed.data.teamId, members: req.userId })
        .select("_id")
        .lean();
    if (!team) {
        throw new errorHandler_1.AppError("Not a member of this team", 403);
    }
    // Upsert: increment count for same match+user+type combo
    const violation = await Violation_1.Violation.findOneAndUpdate({
        match: parsed.data.matchId,
        user: req.userId,
        type: parsed.data.type
    }, {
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
    }, { upsert: true, new: true, lean: true });
    // Get total violation count for this user in this match
    const totalViolations = await Violation_1.Violation.aggregate([
        { $match: { match: match._id, user: req.userId } },
        { $group: { _id: null, total: { $sum: "$count" } } }
    ]);
    const totalCount = totalViolations[0]?.total ?? 0;
    logger_1.logger.info("Violation logged", {
        matchId: parsed.data.matchId,
        userId: req.userId,
        type: parsed.data.type,
        totalViolations: totalCount
    });
    return res.status(200).json({
        violation,
        totalViolations: totalCount,
        warningThreshold: 3,
        autoSubmitThreshold: 5
    });
}
async function getMatchViolations(req, res) {
    if (!req.userId) {
        throw new errorHandler_1.AppError("Unauthorized", 401);
    }
    if (!(0, validate_1.isValidObjectId)(req.params.matchId)) {
        throw new errorHandler_1.AppError("Invalid match ID", 400);
    }
    // Admin only
    if (req.user?.role !== "admin") {
        throw new errorHandler_1.AppError("Admin access required", 403);
    }
    const violations = await Violation_1.Violation.find({ match: req.params.matchId })
        .populate("user", "username email")
        .populate("team", "name")
        .sort({ createdAt: -1 })
        .lean();
    return res.json(violations);
}
async function getUserViolationCount(req, res) {
    if (!req.userId) {
        throw new errorHandler_1.AppError("Unauthorized", 401);
    }
    if (!(0, validate_1.isValidObjectId)(req.params.matchId)) {
        throw new errorHandler_1.AppError("Invalid match ID", 400);
    }
    const totalViolations = await Violation_1.Violation.aggregate([
        {
            $match: {
                match: new mongoose_1.default.Types.ObjectId(req.params.matchId),
                user: new mongoose_1.default.Types.ObjectId(req.userId)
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
