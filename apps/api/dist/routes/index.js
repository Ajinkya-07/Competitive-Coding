"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const mongoose_1 = __importDefault(require("mongoose"));
const authRoutes_1 = __importDefault(require("./authRoutes"));
const tournamentRoutes_1 = __importDefault(require("./tournamentRoutes"));
const matchRoutes_1 = __importDefault(require("./matchRoutes"));
const friendRoutes_1 = __importDefault(require("./friendRoutes"));
const notificationRoutes_1 = __importDefault(require("./notificationRoutes"));
const adminRoutes_1 = __importDefault(require("./adminRoutes"));
const teamRoutes_1 = __importDefault(require("./teamRoutes"));
const historyRoutes_1 = __importDefault(require("./historyRoutes"));
const antiCheatRoutes_1 = __importDefault(require("./antiCheatRoutes"));
const router = (0, express_1.Router)();
// Health checks
router.get("/health", (_req, res) => res.json({ status: "ok", timestamp: new Date().toISOString() }));
router.get("/health/details", (_req, res) => {
    const state = mongoose_1.default.connection.readyState;
    const dbStates = { 0: "disconnected", 1: "connected", 2: "connecting", 3: "disconnecting" };
    res.json({
        status: "ok",
        db: state === 1 ? "up" : "down",
        dbState: dbStates[state] ?? "unknown",
        uptime: process.uptime(),
        timestamp: new Date().toISOString()
    });
});
// Feature routes
router.use("/auth", authRoutes_1.default);
router.use("/tournaments", tournamentRoutes_1.default);
router.use("/matches", matchRoutes_1.default);
router.use("/friends", friendRoutes_1.default);
router.use("/notifications", notificationRoutes_1.default);
router.use("/admin", adminRoutes_1.default);
router.use("/teams", teamRoutes_1.default);
router.use("/history", historyRoutes_1.default);
router.use("/anticheat", antiCheatRoutes_1.default);
exports.default = router;
