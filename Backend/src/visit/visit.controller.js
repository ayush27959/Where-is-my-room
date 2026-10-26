import mongoose from "mongoose";
import NotificationModel from "../notification/notification.model.js";
import PropertyModel from "../property/property.model.js";
import VisitModel from "./visit.model.js";

export const createVisitRequest = async (req, res) => {
  try {
    if (!["tenant", "user"].includes(req.user.role)) {
      return res.status(403).json({ message: "A renter account is required to request a room visit" });
    }
    const { propertyId, scheduledAt, message = "" } = req.body;
    if (!mongoose.isValidObjectId(propertyId)) {
      return res.status(400).json({ message: "Select a valid listing" });
    }
    if (typeof message !== "string" || message.length > 500) {
      return res.status(400).json({ message: "Visit message must be 500 characters or fewer" });
    }
    const visitDate = new Date(scheduledAt);
    if (!scheduledAt || Number.isNaN(visitDate.getTime()) || visitDate <= new Date()) {
      return res.status(400).json({ message: "Choose a future visit date and time" });
    }
    visitDate.setSeconds(0, 0);

    const property = await PropertyModel.findOne({ _id: propertyId, status: "Available" });
    if (!property) return res.status(404).json({ message: "This listing is no longer available" });
    if (String(property.ownerId) === String(req.user.id)) {
      return res.status(400).json({ message: "You cannot request a visit to your own listing" });
    }

    const activeVisit = await VisitModel.exists({
      propertyId: property._id,
      requesterId: req.user.id,
      status: { $in: ["Pending", "Confirmed"] },
    });
    if (activeVisit) {
      return res.status(409).json({ message: "You already have an active visit request for this listing" });
    }

    const visit = await VisitModel.create({
      propertyId: property._id,
      requesterId: req.user.id,
      ownerId: property.ownerId,
      scheduledAt: visitDate,
      message: message.trim(),
    });
    try {
      await NotificationModel.create({
        recipientId: property.ownerId,
        actorId: req.user.id,
        type: "visit-request",
        message: "A renter requested a time to visit your listing.",
        link: "/app",
      });
    } catch (notificationError) {
      console.error("Visit request notification could not be created:", notificationError);
    }
    return res.status(201).json(visit);
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({ message: error.message });
    }
    console.error("Room visit request creation failed:", error);
    return res.status(500).json({ message: "Unable to send room visit request" });
  }
};

export const getMyVisitRequests = async (req, res) => {
  try {
    const visits = await VisitModel.find({ requesterId: req.user.id })
      .populate("propertyId", "title city locality monthlyRent")
      .populate("ownerId", "fullname")
      .sort({ scheduledAt: 1 })
      .lean();
    return res.json(visits);
  } catch (error) {
    console.error("Renter room visit requests lookup failed:", error);
    return res.status(500).json({ message: "Unable to load your visit requests" });
  }
};

export const getReceivedVisitRequests = async (req, res) => {
  try {
    if (req.user.role !== "owner") {
      return res.status(403).json({ message: "An owner account is required to view visit requests" });
    }
    const visits = await VisitModel.find({ ownerId: req.user.id })
      .populate("propertyId", "title city locality")
      .populate("requesterId", "fullname email mobile")
      .sort({ scheduledAt: 1 })
      .lean();
    return res.json(visits);
  } catch (error) {
    console.error("Owner room visit requests lookup failed:", error);
    return res.status(500).json({ message: "Unable to load received visit requests" });
  }
};

export const updateVisitRequestStatus = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid visit request id" });
    }
    if (req.user.role !== "owner") {
      return res.status(403).json({ message: "An owner account is required to respond to visit requests" });
    }
    const { status } = req.body;
    if (!["Confirmed", "Declined"].includes(status)) {
      return res.status(400).json({ message: "Choose whether to confirm or decline this visit request" });
    }

    if (status === "Confirmed") {
      const pendingVisit = await VisitModel.findOne({
        _id: req.params.id,
        ownerId: req.user.id,
        status: "Pending",
      }).select("propertyId scheduledAt").lean();
      if (pendingVisit && pendingVisit.scheduledAt <= new Date()) {
        return res.status(409).json({ message: "This requested visit time has already passed" });
      }
      if (pendingVisit && !await PropertyModel.exists({
        _id: pendingVisit.propertyId,
        ownerId: req.user.id,
        status: "Available",
      })) {
        return res.status(409).json({ message: "This listing is no longer available for visits" });
      }
    }

    const filter = { _id: req.params.id, ownerId: req.user.id, status: "Pending" };
    if (status === "Confirmed") filter.scheduledAt = { $gt: new Date() };
    const visit = await VisitModel.findOneAndUpdate(
      filter,
      { status },
      { new: true, runValidators: true },
    );
    if (!visit) {
      const pendingVisit = await VisitModel.exists({
        _id: req.params.id,
        ownerId: req.user.id,
        status: "Pending",
      });
      if (pendingVisit && status === "Confirmed") {
        return res.status(409).json({ message: "This requested visit time has already passed" });
      }
      return res.status(404).json({ message: "Pending visit request not found" });
    }

    try {
      await NotificationModel.create({
        recipientId: visit.requesterId,
        actorId: req.user.id,
        type: "visit-update",
        message: `The owner ${status.toLowerCase()} your room visit request.`,
        link: "/app",
      });
    } catch (notificationError) {
      console.error("Visit status notification could not be created:", notificationError);
    }
    return res.json(visit);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "The owner has already confirmed another visit for this time. Please contact them to choose a different time." });
    }
    console.error("Room visit request update failed:", error);
    return res.status(500).json({ message: "Unable to update visit request" });
  }
};
