import { Router } from "express";
import { listNotifications, markNotificationRead } from "../controllers/notificationController";
import { requireAuth } from "../middleware/auth";
import { asyncHandler } from "../middleware/errorHandler";

const router = Router();

router.get("/", requireAuth, asyncHandler(listNotifications));
router.post("/read", requireAuth, asyncHandler(markNotificationRead));

export default router;
