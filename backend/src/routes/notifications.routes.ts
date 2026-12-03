import { Router } from "express";
import {
  listNotifications,
  markNotificationRead,
} from "../controllers/notifications.controller.js";
import { requireAuth } from "../middleware/require-auth.js";

export const notificationsRouter = Router();

notificationsRouter.use(requireAuth);
notificationsRouter.get("/", listNotifications);
notificationsRouter.patch("/:notificationId/read", markNotificationRead);
