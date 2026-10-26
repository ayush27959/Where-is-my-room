import mongoose from "mongoose";

const { Schema, model } = mongoose;

const NotificationSchema = new Schema({
  recipientId: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  actorId: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  type: {
    type: String,
    enum: ["inquiry", "inquiry-update", "booking", "booking-update", "visit-request", "visit-update"],
    required: true,
  },
  message: {
    type: String,
    required: true,
    trim: true,
    maxlength: 240,
  },
  link: {
    type: String,
    required: true,
  },
  isRead: {
    type: Boolean,
    default: false,
    index: true,
  },
}, { timestamps: true });

const NotificationModel = model("Notification", NotificationSchema);
export default NotificationModel;
