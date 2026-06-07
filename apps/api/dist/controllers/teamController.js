"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createTeam = createTeam;
exports.listTeams = listTeams;
const mongoose_1 = __importDefault(require("mongoose"));
const zod_1 = require("zod");
const Team_1 = require("../models/Team");
const User_1 = require("../models/User");
const errorHandler_1 = require("../middleware/errorHandler");
const validate_1 = require("../utils/validate");
const teamSchema = zod_1.z.object({
    name: zod_1.z.string().min(3).max(50),
    mode: zod_1.z.enum(["solo", "duo"]),
    members: zod_1.z.array(zod_1.z.string()).optional()
});
async function createTeam(req, res) {
    const parsed = teamSchema.safeParse(req.body);
    if (!parsed.success)
        throw new errorHandler_1.AppError("Invalid team payload", 400);
    if (!req.userId)
        throw new errorHandler_1.AppError("Unauthorized", 401);
    const memberIds = parsed.data.members?.length
        ? Array.from(new Set(parsed.data.members))
        : [req.userId];
    if (!memberIds.includes(req.userId))
        memberIds.push(req.userId);
    // Validate member IDs
    if (memberIds.some((id) => !(0, validate_1.isValidObjectId)(id)))
        throw new errorHandler_1.AppError("Invalid member ID", 400);
    if (parsed.data.mode === "solo" && memberIds.length !== 1)
        throw new errorHandler_1.AppError("Solo teams must have exactly one member", 400);
    if (parsed.data.mode === "duo" && memberIds.length !== 2)
        throw new errorHandler_1.AppError("Duo teams must have exactly two members", 400);
    const existingMembers = await User_1.User.find({ _id: { $in: memberIds } }).select("_id").lean();
    if (existingMembers.length !== memberIds.length)
        throw new errorHandler_1.AppError("One or more members were not found", 404);
    const team = await Team_1.Team.create({
        name: parsed.data.name,
        mode: parsed.data.mode,
        members: memberIds.map((id) => new mongoose_1.default.Types.ObjectId(id))
    });
    return res.status(201).json(team);
}
async function listTeams(req, res) {
    if (!req.userId)
        throw new errorHandler_1.AppError("Unauthorized", 401);
    const teams = await Team_1.Team.find({ members: new mongoose_1.default.Types.ObjectId(req.userId) })
        .sort({ createdAt: -1 })
        .lean();
    return res.json(teams);
}
