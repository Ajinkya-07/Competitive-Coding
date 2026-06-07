import { Router } from "express";
import {
    createQuestion,
    createMatch,
    listQuestions,
    listTeams,
    listTournaments,
    listUsers,
    setTournamentStatus,
    setUserBan
} from "../controllers/adminController";
import { requireAuth } from "../middleware/auth";
import { requireAdmin } from "../middleware/requireAdmin";
import { asyncHandler } from "../middleware/errorHandler";

const router = Router();

router.use(requireAuth, requireAdmin);

router.get("/users", asyncHandler(listUsers));
router.patch("/users/:userId/ban", asyncHandler(setUserBan));
router.get("/tournaments", asyncHandler(listTournaments));
router.patch("/tournaments/:tournamentId/status", asyncHandler(setTournamentStatus));
router.get("/questions", asyncHandler(listQuestions));
router.post("/questions", asyncHandler(createQuestion));
router.get("/teams", asyncHandler(listTeams));
router.post("/matches", asyncHandler(createMatch));

export default router;
