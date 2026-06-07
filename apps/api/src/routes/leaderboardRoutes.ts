import { Router } from "express";
import { asyncHandler } from "../middleware/errorHandler";
import { getLeaderboard } from "../controllers/leaderboardController";

const router = Router();

router.get("/", asyncHandler(getLeaderboard));

export default router;
