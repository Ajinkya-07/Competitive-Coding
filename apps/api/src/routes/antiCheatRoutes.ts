import { Router } from "express";
import rateLimit from "express-rate-limit";
import { requireAuth } from "../middleware/auth";
import { requireAdmin } from "../middleware/requireAdmin";
import { asyncHandler } from "../middleware/errorHandler";
import { logViolation, getMatchViolations, getUserViolationCount } from "../controllers/antiCheatController";

const router = Router();

// Rate limit violation logging to prevent spam (30 per 15 min per IP)
const violationLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { status: "error", message: "Too many violation reports" }
});

// Log a violation (authenticated user)
router.post(
    "/matches/:matchId/violations",
    violationLimiter,
    requireAuth as any,
    asyncHandler(logViolation as any)
);

// Get user's violation count for a match
router.get(
    "/matches/:matchId/violations/me",
    requireAuth as any,
    asyncHandler(getUserViolationCount as any)
);

// Admin: get all violations for a match
router.get(
    "/matches/:matchId/violations",
    requireAuth as any,
    requireAdmin as any,
    asyncHandler(getMatchViolations as any)
);

export default router;
