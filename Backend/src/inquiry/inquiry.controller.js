import mongoose from "mongoose";
import InquiryModel from "./inquiry.model.js";
import PropertyModel from "../property/property.model.js";
import NotificationModel from "../notification/notification.model.js";

export const createInquiry = async (req, res) => {
  try {
    const { propertyId, message } = req.body;
    if (!mongoose.isValidObjectId(propertyId)) {
      return res.status(400).json({ message: "Select a valid property" });
    }
    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ message: "Please include a message for the owner" });
    }

    const property = await PropertyModel.findOne({ _id: propertyId, status: "Available" });
    if (!property) return res.status(404).json({ message: "Property is no longer available" });
    if (String(property.ownerId) === String(req.user.id)) {
      return res.status(400).json({ message: "You cannot enquire about your own listing" });
    }

    const inquiry = await InquiryModel.create({
      propertyId: property._id,
      requesterId: req.user.id,
      ownerId: property.ownerId,
      message: message.trim(),
    });
    try {
      await NotificationModel.create({
        recipientId: property.ownerId,
        actorId: req.user.id,
        type: "inquiry",
        message: "You have a new enquiry about your listing.",
        link: "/app",
      });
    } catch (notificationError) {
      console.error("New inquiry notification could not be created:", notificationError);
    }
    return res.status(201).json(inquiry);
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({ message: error.message });
    }
    console.error("Inquiry creation failed:", error);
    return res.status(500).json({ message: "Unable to send your enquiry" });
  }
};

export const getMyInquiries = async (req, res) => {
  try {
    const inquiries = await InquiryModel.find({ requesterId: req.user.id })
      .populate("propertyId", "title city locality monthlyRent images")
      .populate("ownerId", "fullname email mobile")
      .sort({ createdAt: -1 })
      .lean();
    return res.json(inquiries);
  } catch (error) {
    console.error("User inquiry lookup failed:", error);
    return res.status(500).json({ message: "Unable to load your enquiries" });
  }
};

export const getReceivedInquiries = async (req, res) => {
  try {
    const inquiries = await InquiryModel.find({ ownerId: req.user.id })
      .populate("propertyId", "title city locality monthlyRent")
      .populate("requesterId", "fullname email mobile")
      .sort({ createdAt: -1 })
      .lean();
    return res.json(inquiries);
  } catch (error) {
    console.error("Owner inquiry lookup failed:", error);
    return res.status(500).json({ message: "Unable to load received enquiries" });
  }
};

export const updateInquiryStatus = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid enquiry id" });
    }
    const { status } = req.body;
    if (!["Responded", "Accepted", "Declined"].includes(status)) {
      return res.status(400).json({ message: "Invalid enquiry status" });
    }

    const filter = { _id: req.params.id };
    if (req.user.role !== "admin") filter.ownerId = req.user.id;
    const inquiry = await InquiryModel.findOneAndUpdate(filter, { status }, { new: true });
    if (!inquiry) return res.status(404).json({ message: "Enquiry not found" });
    try {
      await NotificationModel.create({
        recipientId: inquiry.requesterId,
        actorId: req.user.id,
        type: "inquiry-update",
        message: `The owner ${status.toLowerCase()} your enquiry.`,
        link: "/app",
      });
    } catch (notificationError) {
      console.error("Inquiry update notification could not be created:", notificationError);
    }
    return res.json(inquiry);
  } catch (error) {
    console.error("Inquiry update failed:", error);
    return res.status(500).json({ message: "Unable to update enquiry" });
  }
};
