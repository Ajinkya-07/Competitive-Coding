import { Router } from "express";
import { createTeam, listTeams } from "../controllers/teamController";
import { requireAuth } from "../middleware/auth";
import { asyncHandler } from "../middleware/errorHandler";

const router = Router();

router.get("/", requireAuth, asyncHandler(listTeams));
router.post("/", requireAuth, asyncHandler(createTeam));

export default router;
