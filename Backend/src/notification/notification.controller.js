import mongoose from "mongoose";
import NotificationModel from "./notification.model.js";

export const getNotifications = async (req, res) => {
  try {
    const notifications = await NotificationModel.find({ recipientId: req.user.id })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();
    const unread = notifications.reduce((count, item) => count + Number(!item.isRead), 0);
    return res.json({ data: notifications, unread });
  } catch (error) {
    console.error("Notification lookup failed:", error);
    return res.status(500).json({ message: "Unable to load notifications" });
  }
};

export const markNotificationRead = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid notification id" });
    }
    const notification = await NotificationModel.findOneAndUpdate(
      { _id: req.params.id, recipientId: req.user.id },
      { isRead: true },
      { new: true }
    );
    if (!notification) return res.status(404).json({ message: "Notification not found" });
    return res.json(notification);
  } catch (error) {
    console.error("Notification update failed:", error);
    return res.status(500).json({ message: "Unable to update notification" });
  }
};

export const markAllNotificationsRead = async (req, res) => {
  try {
    await NotificationModel.updateMany(
      { recipientId: req.user.id, isRead: false },
      { isRead: true }
    );
    return res.json({ message: "Notifications marked as read" });
  } catch (error) {
    console.error("Notification update failed:", error);
    return res.status(500).json({ message: "Unable to update notifications" });
  }
};
