import type { Request, Response } from "express";
import { z } from "zod";
import { User } from "../models/User";
import { signAccessToken } from "../utils/jwt";
import { AppError } from "../middleware/errorHandler";

const signupSchema = z.object({
    username: z
        .string()
        .min(3, "Username must be at least 3 characters")
        .max(30, "Username must be at most 30 characters")
        .regex(/^[a-zA-Z0-9_]+$/, "Username can only contain letters, numbers, and underscores"),
    email: z.string().email("Invalid email address"),
    password: z
        .string()
        .min(8, "Password must be at least 8 characters")
        .max(128, "Password must be at most 128 characters")
});

const loginSchema = z.object({
    email: z.string().email("Invalid email address"),
    password: z.string().min(1, "Password is required")
});

function sanitizeUser(user: any) {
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

export async function signup(req: Request, res: Response) {
    const parsed = signupSchema.safeParse(req.body);
    if (!parsed.success) {
        const messages = parsed.error.issues.map((i) => i.message).join(", ");
        throw new AppError(messages, 400);
    }

    const existing = await User.findOne({
        $or: [{ email: parsed.data.email }, { username: parsed.data.username }]
    }).lean();

    if (existing) {
        const field = existing.email === parsed.data.email ? "email" : "username";
        throw new AppError(`A user with this ${field} already exists`, 409);
    }

    const user = await User.create(parsed.data);
    const token = signAccessToken(user.id);

    return res.status(201).json({
        token,
        user: sanitizeUser(user)
    });
}

export async function login(req: Request, res: Response) {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new AppError("Invalid login data", 400);
    }

    const user = await User.findOne({ email: parsed.data.email });
    if (!user) {
        throw new AppError("Invalid credentials", 401);
    }

    if (user.isBanned) {
        throw new AppError("Account is banned", 403);
    }

    const isValid = await user.comparePassword(parsed.data.password);
    if (!isValid) {
        throw new AppError("Invalid credentials", 401);
    }

    const token = signAccessToken(user.id);

    return res.json({
        token,
        user: sanitizeUser(user)
    });
}
