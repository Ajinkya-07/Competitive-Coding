"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireAdmin = requireAdmin;
const User_1 = require("../models/User");
async function requireAdmin(req, res, next) {
    if (!req.userId) {
        return res.status(401).json({ status: "error", message: "Unauthorized" });
    }
    try {
        // Use cached user from auth middleware if available, otherwise fetch
        const user = req.user ?? (await User_1.User.findById(req.userId).select("role isBanned").lean());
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
    }
    catch {
        return res.status(500).json({ status: "error", message: "Authorization check failed" });
    }
}
