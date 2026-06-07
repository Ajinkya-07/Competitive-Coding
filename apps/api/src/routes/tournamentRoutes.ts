import { Router } from "express";
import {
    advanceTournament,
    createTournament,
    getTournamentById,
    generateBracketForTournament,
    listTournaments,
    listTournamentMatches,
    registerTeam
} from "../controllers/tournamentController";
import { requireAuth } from "../middleware/auth";
import { requireAdmin } from "../middleware/requireAdmin";
import { asyncHandler } from "../middleware/errorHandler";

const router = Router();

router.get("/", asyncHandler(listTournaments));
router.get("/:tournamentId", asyncHandler(getTournamentById));
router.get("/:tournamentId/matches", requireAuth, asyncHandler(listTournamentMatches));
router.post("/", requireAuth, requireAdmin, asyncHandler(createTournament));
router.post("/:tournamentId/register", requireAuth, asyncHandler(registerTeam));
router.post("/:tournamentId/bracket", requireAuth, requireAdmin, asyncHandler(generateBracketForTournament));
router.post("/:tournamentId/advance", requireAuth, requireAdmin, asyncHandler(advanceTournament));

export default router;
