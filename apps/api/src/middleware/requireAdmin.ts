import type { NextFunction, Response } from "express";
import { User } from "../models/User";
import type { AuthRequest } from "./auth";

export async function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
    if (!req.userId) {
        return res.status(401).json({ status: "error", message: "Unauthorized" });
    }

    try {
        // Use cached user from auth middleware if available, otherwise fetch
        const user = req.user ?? (await User.findById(req.userId).select("role isBanned").lean());
        if (!user) {
            return res.status(401).json({ status: "error", message: "User not found" });
        }

        if (user.isBanned) {
            return res.status(403).json({ status: "error", message: "Account is banned" });
        }

        if (user.role !== "admin") {
            return res.status(403).json({ status: "error", message: "Admin access required" });
        }

        return next();
    } catch {
        return res.status(500).json({ status: "error", message: "Authorization check failed" });
    }
}
