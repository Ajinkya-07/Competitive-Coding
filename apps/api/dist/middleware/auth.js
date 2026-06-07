"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireAuth = requireAuth;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const env_1 = require("../config/env");
const User_1 = require("../models/User");
function requireAuth(req, res, next) {
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) {
        return res.status(401).json({ status: "error", message: "Missing authorization token" });
    }
    const token = header.slice(7);
    if (!token) {
        return res.status(401).json({ status: "error", message: "Missing authorization token" });
    }
    try {
        const payload = jsonwebtoken_1.default.verify(token, env_1.env.JWT_SECRET);
        req.userId = payload.sub;
        return User_1.User.findById(payload.sub)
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
            req.user = user;
            return next();
        })
            .catch(() => res.status(401).json({ status: "error", message: "Authorization failed" }));
    }
    catch {
        return res.status(401).json({ status: "error", message: "Invalid or expired token" });
    }
}
