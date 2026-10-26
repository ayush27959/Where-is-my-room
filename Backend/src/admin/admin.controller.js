import UserModel from "../user/user.model.js";
import PropertyModel from "../property/property.model.js";
import InquiryModel from "../inquiry/inquiry.model.js";
import ReviewModel from "../review/review.model.js";
import mongoose from "mongoose";

const adminPropertyFields = [
  "title",
  "description",
  "propertyType",
  "city",
  "state",
  "locality",
  "postalCode",
  "location",
  "address",
  "monthlyRent",
  "securityDeposit",
  "bedrooms",
  "furnishing",
  "availableFrom",
  "amenities",
  "images",
  "contactPhone",
  "status",
];

export const getAdminOverview = async (req, res) => {
  try {
    const [
      totalUsers,
      owners,
      renters,
      totalListings,
      totalInquiries,
      totalReviews,
      popularCities,
    ] = await Promise.all([
      UserModel.countDocuments(),
      UserModel.countDocuments({ role: "owner" }),
      UserModel.countDocuments({ role: { $in: ["tenant", "user"] } }),
      PropertyModel.countDocuments(),
      InquiryModel.countDocuments(),
      ReviewModel.countDocuments(),
      PropertyModel.aggregate([
        { $match: { status: "Available" } },
        {
          $group: {
            _id: "$city",
            listings: { $sum: 1 },
            averageRent: { $avg: "$monthlyRent" },
          },
        },
        { $sort: { listings: -1 } },
        { $limit: 5 },
      ]),
    ]);

    return res.json({
      totalUsers,
      owners,
      renters,
      totalListings,
      totalInquiries,
      totalReviews,
      popularCities: popularCities.map((city) => ({
        city: city._id,
        listings: city.listings,
        averageRent: Math.round(city.averageRent),
      })),
    });
  } catch (error) {
    console.error("Admin overview failed:", error);
    return res.status(500).json({ message: "Unable to load admin overview" });
  }
};

export const getAdminProperties = async (req, res) => {
  try {
    const properties = await PropertyModel.find()
      .populate("ownerId", "fullname email")
      .sort({ createdAt: -1 })
      .limit(300)
      .lean();
    return res.json(properties.map((property) => {
      delete property.isVerified;
      return property;
    }));
  } catch (error) {
    console.error("Admin property list failed:", error);
    return res.status(500).json({ message: "Unable to load marketplace listings" });
  }
};

export const updateAdminProperty = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid listing id" });
    }
    const updates = Object.fromEntries(
      adminPropertyFields
        .filter((field) => req.body[field] !== undefined)
        .map((field) => [field, req.body[field]])
    );
    if (!Object.keys(updates).length) {
      return res.status(400).json({ message: "Provide listing fields to update" });
    }

    const property = await PropertyModel.findByIdAndUpdate(
      req.params.id,
      updates,
      { new: true, runValidators: true }
    );
    if (!property) return res.status(404).json({ message: "Listing not found" });
    return res.json(property);
  } catch (error) {
    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({ message: error.message });
    }
    console.error("Admin listing update failed:", error);
    return res.status(500).json({ message: "Unable to update listing" });
  }
};

export const getAdminInquiries = async (req, res) => {
  try {
    const inquiries = await InquiryModel.find()
      .populate("propertyId", "title city locality")
      .populate("requesterId", "fullname email")
      .populate("ownerId", "fullname email")
      .sort({ createdAt: -1 })
      .limit(300)
      .lean();
    return res.json(inquiries);
  } catch (error) {
    console.error("Admin inquiry list failed:", error);
    return res.status(500).json({ message: "Unable to load enquiries" });
  }
};

export const getAdminReviews = async (req, res) => {
  try {
    const reviews = await ReviewModel.find()
      .populate("propertyId", "title city locality")
      .populate("reviewerId", "fullname email")
      .sort({ createdAt: -1 })
      .limit(300)
      .lean();
    return res.json(reviews);
  } catch (error) {
    console.error("Admin review list failed:", error);
    return res.status(500).json({ message: "Unable to load reviews" });
  }
};

export const getOwnerVerificationRequests = async (req, res) => {
  try {
    const owners = await UserModel.find({
      role: "owner",
      ownerVerificationStatus: { $in: ["pending", "approved", "rejected"] },
    })
      .select("fullname email mobile ownerVerificationStatus createdAt ownerVerificationReviewedAt")
      .sort({ ownerVerificationStatus: 1, createdAt: -1 })
      .lean();
    return res.json(owners);
  } catch (error) {
    console.error("Owner verification requests lookup failed:", error);
    return res.status(500).json({ message: "Unable to load owner verification requests" });
  }
};

export const updateOwnerVerification = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid owner id" });
    }
    const { status } = req.body;
    if (!["approved", "rejected", "pending"].includes(status)) {
      return res.status(400).json({ message: "Select a valid owner verification status" });
    }

    const owner = await UserModel.findOneAndUpdate(
      {
        _id: req.params.id,
        role: "owner",
        ownerVerificationStatus: { $in: ["pending", "approved", "rejected"] },
      },
      {
        ownerVerificationStatus: status,
        ownerVerificationReviewedAt: status === "pending" ? null : new Date(),
        ownerVerificationReviewedBy: status === "pending" ? null : req.user.id,
      },
      { new: true, runValidators: true }
    ).select("fullname email mobile ownerVerificationStatus ownerVerificationReviewedAt");
    if (!owner) return res.status(404).json({ message: "Owner verification request not found" });
    return res.json(owner);
  } catch (error) {
    console.error("Owner verification update failed:", error);
    return res.status(500).json({ message: "Unable to update owner verification status" });
  }
};

export const deleteAdminInquiry = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid enquiry id" });
    }
    const inquiry = await InquiryModel.findByIdAndDelete(req.params.id);
    if (!inquiry) return res.status(404).json({ message: "Enquiry not found" });
    return res.json({ message: "Enquiry removed" });
  } catch (error) {
    console.error("Admin inquiry removal failed:", error);
    return res.status(500).json({ message: "Unable to remove enquiry" });
  }
};

export const deleteAdminReview = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid review id" });
    }
    const review = await ReviewModel.findByIdAndDelete(req.params.id);
    if (!review) return res.status(404).json({ message: "Review not found" });
    return res.json({ message: "Review removed" });
  } catch (error) {
    console.error("Admin review removal failed:", error);
    return res.status(500).json({ message: "Unable to remove review" });
  }
};
