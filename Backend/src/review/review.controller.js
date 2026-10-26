import mongoose from "mongoose";
import InquiryModel from "../inquiry/inquiry.model.js";
import PropertyModel from "../property/property.model.js";
import ReviewModel from "./review.model.js";

export const getPropertyReviews = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid property id" });
    }
    const [reviews, summary] = await Promise.all([
      ReviewModel.find({ propertyId: req.params.id })
        .populate("reviewerId", "fullname")
        .sort({ createdAt: -1 })
        .lean(),
      ReviewModel.aggregate([
        { $match: { propertyId: new mongoose.Types.ObjectId(req.params.id) } },
        { $group: { _id: null, average: { $avg: "$rating" }, total: { $sum: 1 } } },
      ]),
    ]);
    return res.json({
      data: reviews,
      average: summary[0]?.average ? Math.round(summary[0].average * 10) / 10 : 0,
      total: summary[0]?.total || 0,
    });
  } catch (error) {
    console.error("Property reviews lookup failed:", error);
    return res.status(500).json({ message: "Unable to load reviews" });
  }
};

export const createPropertyReview = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid property id" });
    }
    if (!["tenant", "user"].includes(req.user.role)) {
      return res.status(403).json({ message: "Only renters can review a place" });
    }

    const property = await PropertyModel.findById(req.params.id).select("ownerId");
    if (!property) return res.status(404).json({ message: "Property not found" });
    if (String(property.ownerId) === String(req.user.id)) {
      return res.status(403).json({ message: "Owners cannot review their own listing" });
    }

    const acceptedInquiry = await InquiryModel.exists({
      propertyId: property._id,
      requesterId: req.user.id,
      status: "Accepted",
    });
    if (!acceptedInquiry) {
      return res.status(403).json({ message: "You can review after the owner accepts your enquiry" });
    }

    const review = await ReviewModel.create({
      propertyId: property._id,
      ownerId: property.ownerId,
      reviewerId: req.user.id,
      rating: req.body.rating,
      comment: req.body.comment,
      verifiedStay: true,
    });
    return res.status(201).json(review);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "You have already reviewed this place" });
    }
    if (error.name === "ValidationError") {
      return res.status(400).json({ message: error.message });
    }
    console.error("Property review creation failed:", error);
    return res.status(500).json({ message: "Unable to submit your review" });
  }
};
