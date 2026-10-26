import mongoose from "mongoose";
import BookingModel from "./booking.model.js";
import PropertyModel from "../property/property.model.js";
import NotificationModel from "../notification/notification.model.js";

const bookingAmount = 500;
const paymentMethods = ["upi", "card", "net_banking"];

export const createBookingRequest = async (req, res) => {
  try {
    if (!["tenant", "user"].includes(req.user.role)) {
      return res.status(403).json({ message: "A renter account is required to request a booking" });
    }
    const { propertyId, message = "", paymentMethod } = req.body;
    if (!mongoose.isValidObjectId(propertyId)) {
      return res.status(400).json({ message: "Select a valid listing" });
    }
    if (typeof message !== "string" || message.length > 1000) {
      return res.status(400).json({ message: "Booking message must be 1000 characters or fewer" });
    }
    if (!paymentMethods.includes(paymentMethod)) {
      return res.status(400).json({ message: "Select a valid demo payment method" });
    }

    const property = await PropertyModel.findOne({ _id: propertyId, status: "Available" });
    if (!property) return res.status(404).json({ message: "This listing is no longer available" });
    if (String(property.ownerId) === String(req.user.id)) {
      return res.status(400).json({ message: "You cannot request your own listing" });
    }

    const activeRequest = await BookingModel.exists({
      propertyId: property._id,
      requesterId: req.user.id,
      status: { $in: ["Pending", "Accepted"] },
    });
    if (activeRequest) {
      return res.status(409).json({ message: "You already have an active request for this listing" });
    }

    const booking = await BookingModel.create({
      propertyId: property._id,
      requesterId: req.user.id,
      ownerId: property.ownerId,
      message: message.trim(),
      payment: {
        amount: bookingAmount,
        method: paymentMethod,
        status: "simulated",
      },
    });

    try {
      await NotificationModel.create({
        recipientId: property.ownerId,
        actorId: req.user.id,
        type: "booking",
        message: "A renter sent a room booking request with a demo payment simulation.",
        link: "/app",
      });
    } catch (notificationError) {
      console.error("Booking request notification could not be created:", notificationError);
    }

    return res.status(201).json(booking);
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({ message: error.message });
    }
    console.error("Booking request creation failed:", error);
    return res.status(500).json({ message: "Unable to send booking request" });
  }
};

export const getMyBookingRequests = async (req, res) => {
  try {
    const bookings = await BookingModel.find({ requesterId: req.user.id })
      .populate("propertyId", "title city locality monthlyRent")
      .populate("ownerId", "fullname")
      .sort({ createdAt: -1 })
      .lean();
    return res.json(bookings);
  } catch (error) {
    console.error("Renter booking requests lookup failed:", error);
    return res.status(500).json({ message: "Unable to load your booking requests" });
  }
};

export const getReceivedBookingRequests = async (req, res) => {
  try {
    if (req.user.role !== "owner") {
      return res.status(403).json({ message: "An owner account is required to view booking requests" });
    }
    const bookings = await BookingModel.find({ ownerId: req.user.id })
      .populate("propertyId", "title city locality monthlyRent")
      .populate("requesterId", "fullname email mobile")
      .sort({ createdAt: -1 })
      .lean();
    return res.json(bookings);
  } catch (error) {
    console.error("Owner booking requests lookup failed:", error);
    return res.status(500).json({ message: "Unable to load received booking requests" });
  }
};

export const updateBookingRequestStatus = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid booking request id" });
    }
    if (req.user.role !== "owner") {
      return res.status(403).json({ message: "An owner account is required to respond to booking requests" });
    }
    const { status } = req.body;
    if (!["Accepted", "Declined"].includes(status)) {
      return res.status(400).json({ message: "Choose whether to accept or decline this booking request" });
    }

    const filter = { _id: req.params.id, ownerId: req.user.id, status: "Pending" };
    const pendingBooking = await BookingModel.findOne(filter);
    if (!pendingBooking) return res.status(404).json({ message: "Pending booking request not found" });

    let reservedPropertyId;
    if (status === "Accepted") {
      const reservedProperty = await PropertyModel.findOneAndUpdate(
        { _id: pendingBooking.propertyId, ownerId: req.user.id, status: "Available" },
        { status: "Rented" },
        { new: true }
      );
      if (!reservedProperty) {
        return res.status(409).json({ message: "This listing is no longer available to accept" });
      }
      reservedPropertyId = reservedProperty._id;
    }

    let booking;
    try {
      booking = await BookingModel.findOneAndUpdate(
        filter,
        { status },
        { new: true, runValidators: true }
      );
    } catch (error) {
      if (reservedPropertyId) {
        await PropertyModel.findOneAndUpdate(
          { _id: reservedPropertyId, ownerId: req.user.id, status: "Rented" },
          { status: "Available" }
        );
      }
      throw error;
    }
    if (!booking) {
      if (reservedPropertyId) {
        await PropertyModel.findOneAndUpdate(
          { _id: reservedPropertyId, ownerId: req.user.id, status: "Rented" },
          { status: "Available" }
        );
      }
      return res.status(404).json({ message: "Pending booking request not found" });
    }

    try {
      await NotificationModel.create({
        recipientId: booking.requesterId,
        actorId: req.user.id,
        type: "booking-update",
        message: `The owner ${status.toLowerCase()} your room booking request.`,
        link: "/app",
      });
    } catch (notificationError) {
      console.error("Booking status notification could not be created:", notificationError);
    }

    return res.json(booking);
  } catch (error) {
    console.error("Booking request update failed:", error);
    return res.status(500).json({ message: "Unable to update booking request" });
  }
};

export const getAllBookingRequests = async (req, res) => {
  try {
    const bookings = await BookingModel.find()
      .populate("propertyId", "title city locality monthlyRent")
      .populate("requesterId", "fullname email")
      .populate("ownerId", "fullname email")
      .sort({ createdAt: -1 })
      .limit(300)
      .lean();
    return res.json(bookings);
  } catch (error) {
    console.error("Admin booking request lookup failed:", error);
    return res.status(500).json({ message: "Unable to load booking requests" });
  }
};
