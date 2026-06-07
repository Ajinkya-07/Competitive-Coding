import { Router } from "express";
import { listMatchHistory, listTournamentHistory } from "../controllers/historyController";
import { requireAuth } from "../middleware/auth";
import { asyncHandler } from "../middleware/errorHandler";

const router = Router();

router.get("/matches", requireAuth, asyncHandler(listMatchHistory));
router.get("/tournaments", requireAuth, asyncHandler(listTournamentHistory));

export default router;
