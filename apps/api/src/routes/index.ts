import { Router } from "express";
import mongoose from "mongoose";
import authRoutes from "./authRoutes";
import tournamentRoutes from "./tournamentRoutes";
import matchRoutes from "./matchRoutes";
import friendRoutes from "./friendRoutes";
import notificationRoutes from "./notificationRoutes";
import adminRoutes from "./adminRoutes";
import teamRoutes from "./teamRoutes";
import historyRoutes from "./historyRoutes";
import antiCheatRoutes from "./antiCheatRoutes";
import leaderboardRoutes from "./leaderboardRoutes";

const router = Router();

// Health checks
router.get("/health", (_req, res) => res.json({ status: "ok", timestamp: new Date().toISOString() }));
router.get("/health/details", (_req, res) => {
    const state = mongoose.connection.readyState;
    const dbStates: Record<number, string> = { 0: "disconnected", 1: "connected", 2: "connecting", 3: "disconnecting" };
    res.json({
        status: "ok",
        db: state === 1 ? "up" : "down",
        dbState: dbStates[state] ?? "unknown",
        uptime: process.uptime(),
        timestamp: new Date().toISOString()
    });
});

// Feature routes
router.use("/auth", authRoutes);
router.use("/tournaments", tournamentRoutes);
router.use("/matches", matchRoutes);
router.use("/friends", friendRoutes);
router.use("/notifications", notificationRoutes);
router.use("/admin", adminRoutes);
router.use("/teams", teamRoutes);
router.use("/history", historyRoutes);
router.use("/anticheat", antiCheatRoutes);
router.use("/leaderboard", leaderboardRoutes);

export default router;
