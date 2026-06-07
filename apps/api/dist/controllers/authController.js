"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.signup = signup;
exports.login = login;
const zod_1 = require("zod");
const User_1 = require("../models/User");
const jwt_1 = require("../utils/jwt");
const errorHandler_1 = require("../middleware/errorHandler");
const signupSchema = zod_1.z.object({
    username: zod_1.z
        .string()
        .min(3, "Username must be at least 3 characters")
        .max(30, "Username must be at most 30 characters")
        .regex(/^[a-zA-Z0-9_]+$/, "Username can only contain letters, numbers, and underscores"),
    email: zod_1.z.string().email("Invalid email address"),
    password: zod_1.z
        .string()
        .min(8, "Password must be at least 8 characters")
        .max(128, "Password must be at most 128 characters")
});
const loginSchema = zod_1.z.object({
    email: zod_1.z.string().email("Invalid email address"),
    password: zod_1.z.string().min(1, "Password is required")
});
function sanitizeUser(user) {
    return {
        id: user.id ?? user._id,
        username: user.username,
        email: user.email,
        rank: user.rank,
        wins: user.wins,
        losses: user.losses,
        role: user.role
    };
}
async function signup(req, res) {
    const parsed = signupSchema.safeParse(req.body);
    if (!parsed.success) {
        const messages = parsed.error.issues.map((i) => i.message).join(", ");
        throw new errorHandler_1.AppError(messages, 400);
    }
    const existing = await User_1.User.findOne({
        $or: [{ email: parsed.data.email }, { username: parsed.data.username }]
    }).lean();
    if (existing) {
        const field = existing.email === parsed.data.email ? "email" : "username";
        throw new errorHandler_1.AppError(`A user with this ${field} already exists`, 409);
    }
    const user = await User_1.User.create(parsed.data);
    const token = (0, jwt_1.signAccessToken)(user.id);
    return res.status(201).json({
        token,
        user: sanitizeUser(user)
    });
}
async function login(req, res) {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new errorHandler_1.AppError("Invalid login data", 400);
    }
    const user = await User_1.User.findOne({ email: parsed.data.email });
    if (!user) {
        throw new errorHandler_1.AppError("Invalid credentials", 401);
    }
    if (user.isBanned) {
        throw new errorHandler_1.AppError("Account is banned", 403);
    }
    const isValid = await user.comparePassword(parsed.data.password);
    if (!isValid) {
        throw new errorHandler_1.AppError("Invalid credentials", 401);
    }
    const token = (0, jwt_1.signAccessToken)(user.id);
    return res.json({
        token,
        user: sanitizeUser(user)
    });
}
