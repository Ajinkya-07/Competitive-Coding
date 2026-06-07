import type { NextFunction, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { User, type UserDocument } from "../models/User";
import type { Request } from "express";

export interface AuthRequest extends Request {
    userId?: string;
    user?: UserDocument | null;
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) {
        return res.status(401).json({ status: "error", message: "Missing authorization token" });
    }

    const token = header.slice(7);
    if (!token) {
        return res.status(401).json({ status: "error", message: "Missing authorization token" });
    }

    try {
        const payload = jwt.verify(token, env.JWT_SECRET) as { sub: string };
        req.userId = payload.sub;

        return User.findById(payload.sub)
            .select("role isBanned")
            .lean()
            .then((user) => {
                if (!user) {
                    return res.status(401).json({ status: "error", message: "User not found" });
                }
                if (user.isBanned) {
                    return res.status(403).json({ status: "error", message: "Account is banned" });
                }
                // Attach minimal user data to request
                req.user = user as unknown as UserDocument;
                return next();
            })
            .catch(() => res.status(401).json({ status: "error", message: "Authorization failed" }));
    } catch {
        return res.status(401).json({ status: "error", message: "Invalid or expired token" });
    }
}
