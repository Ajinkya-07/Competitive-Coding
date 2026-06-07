import { Router } from "express";
import {
    acceptFriendRequest,
    listFriendRequests,
    listFriends,
    rejectFriendRequest,
    removeFriend,
    sendFriendRequest
} from "../controllers/friendController";
import { requireAuth } from "../middleware/auth";
import { asyncHandler } from "../middleware/errorHandler";

const router = Router();

router.get("/", requireAuth, asyncHandler(listFriends));
router.get("/requests", requireAuth, asyncHandler(listFriendRequests));
router.post("/request", requireAuth, asyncHandler(sendFriendRequest));
router.post("/accept", requireAuth, asyncHandler(acceptFriendRequest));
router.post("/reject", requireAuth, asyncHandler(rejectFriendRequest));
router.post("/remove", requireAuth, asyncHandler(removeFriend));

export default router;
