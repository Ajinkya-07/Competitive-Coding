import { Router } from "express";
import { evaluateMatch, getMatch, getMatchResult, startMatch, submitCode } from "../controllers/matchController";
import { requireAuth } from "../middleware/auth";
import { requireAdmin } from "../middleware/requireAdmin";
import { asyncHandler } from "../middleware/errorHandler";
import { matchSubmitLimiter, evaluateLimiter } from "../middleware/rateLimiter";

const router = Router();

router.post("/submit", requireAuth, matchSubmitLimiter, asyncHandler(submitCode));
router.get("/:matchId", requireAuth, asyncHandler(getMatch));
router.get("/:matchId/result", requireAuth, asyncHandler(getMatchResult));
router.post("/:matchId/start", requireAuth, requireAdmin, asyncHandler(startMatch));
router.post("/:matchId/evaluate", requireAuth, requireAdmin, evaluateLimiter, asyncHandler(evaluateMatch));

export default router;
