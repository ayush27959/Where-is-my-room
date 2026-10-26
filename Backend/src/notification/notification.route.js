import { Router } from "express";
import { AdminUserGuard } from "../middleware/guard.js";
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "./notification.controller.js";

const NotificationRouter = Router();
NotificationRouter.use(AdminUserGuard);
NotificationRouter.get("/", getNotifications);
NotificationRouter.patch("/read-all", markAllNotificationsRead);
NotificationRouter.patch("/:id/read", markNotificationRead);

export default NotificationRouter;
