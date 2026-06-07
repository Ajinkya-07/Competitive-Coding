"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const auth_1 = require("../middleware/auth");
const requireAdmin_1 = require("../middleware/requireAdmin");
const errorHandler_1 = require("../middleware/errorHandler");
const antiCheatController_1 = require("../controllers/antiCheatController");
const router = (0, express_1.Router)();
// Rate limit violation logging to prevent spam (30 per 15 min per IP)
const violationLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { status: "error", message: "Too many violation reports" }
});
// Log a violation (authenticated user)
router.post("/matches/:matchId/violations", violationLimiter, auth_1.requireAuth, (0, errorHandler_1.asyncHandler)(antiCheatController_1.logViolation));
// Get user's violation count for a match
router.get("/matches/:matchId/violations/me", auth_1.requireAuth, (0, errorHandler_1.asyncHandler)(antiCheatController_1.getUserViolationCount));
// Admin: get all violations for a match
router.get("/matches/:matchId/violations", auth_1.requireAuth, requireAdmin_1.requireAdmin, (0, errorHandler_1.asyncHandler)(antiCheatController_1.getMatchViolations));
exports.default = router;
