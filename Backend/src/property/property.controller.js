import mongoose from "mongoose";
import PropertyModel from "./property.model.js";
import InquiryModel from "../inquiry/inquiry.model.js";
import ReviewModel from "../review/review.model.js";
import UserModel from "../user/user.model.js";
import {
  getPropertyImageValidationBaseUrl,
  validateUploadedPropertyImages,
} from "./property-image.utils.js";

const editableFields = [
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

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const propertyInput = (body) =>
  Object.fromEntries(
    editableFields
      .filter((field) => body[field] !== undefined)
      .map((field) => [field, body[field]])
  );

export const listProperties = async (req, res) => {
  try {
    const {
      q,
      city,
      locality,
      postalCode,
      type,
      furnishing,
      minRent,
      maxRent,
      latitude,
      longitude,
      radiusKm = "10",
      page = "1",
      limit = "12",
    } = req.query;
    const currentPage = Math.max(1, Number.parseInt(page, 10) || 1);
    const pageSize = Math.min(48, Math.max(1, Number.parseInt(limit, 10) || 12));
    const query = { status: "Available" };
    const coordinatesProvided = latitude !== undefined || longitude !== undefined;
    const lat = Number(latitude);
    const lng = Number(longitude);
    const radius = Number(radiusKm);

    if (coordinatesProvided && (
      !Number.isFinite(lat) || lat < -90 || lat > 90 ||
      !Number.isFinite(lng) || lng < -180 || lng > 180 ||
      !Number.isFinite(radius) || radius < 1 || radius > 100
    )) {
      return res.status(400).json({ message: "Provide valid GPS coordinates and a radius from 1 to 100 km" });
    }
    const nearbyLocation = coordinatesProvided
      ? {
          $geoWithin: {
            $centerSphere: [[lng, lat], radius / 6378.1],
          },
        }
      : null;

    if (type) {
      if (!["PG", "Room", "Flat"].includes(type)) {
        return res.status(400).json({ message: "Invalid property type" });
      }
      query.propertyType = type;
    }
    if (furnishing) query.furnishing = furnishing;
    if (postalCode !== undefined) {
      if (typeof postalCode !== "string" || !/^\d{6}$/.test(postalCode)) {
        return res.status(400).json({ message: "PIN code must contain 6 digits" });
      }
      if (nearbyLocation) {
        query.$and = [{
          $or: [
            { postalCode },
            { location: nearbyLocation },
          ],
        }];
      } else {
        query.postalCode = postalCode;
      }
    } else if (nearbyLocation) {
      query.location = nearbyLocation;
    }

    const addTextFilter = (field, value) => {
      if (typeof value === "string" && value.trim()) {
        query[field] = { $regex: escapeRegex(value.trim()), $options: "i" };
      }
    };

    addTextFilter("city", city);
    addTextFilter("locality", locality);

    if (typeof q === "string" && q.trim()) {
      const match = { $regex: escapeRegex(q.trim()), $options: "i" };
      query.$or = [
        { title: match },
        { city: match },
        { state: match },
        { locality: match },
        { description: match },
        { postalCode: match },
      ];
    }

    const rent = {};
    if (minRent !== undefined && Number.isFinite(Number(minRent)) && Number(minRent) >= 0) {
      rent.$gte = Number(minRent);
    }
    if (maxRent !== undefined && Number.isFinite(Number(maxRent)) && Number(maxRent) >= 0) {
      rent.$lte = Number(maxRent);
    }
    if (Object.keys(rent).length) query.monthlyRent = rent;

    const [foundProperties, total] = await Promise.all([
      PropertyModel.find(query)
        .populate("ownerId", "fullname")
        .sort({ createdAt: -1 })
        .skip(coordinatesProvided ? 0 : (currentPage - 1) * pageSize)
        .limit(coordinatesProvided ? 500 : pageSize)
        .lean(),
      PropertyModel.countDocuments(query),
    ]);
    let properties = foundProperties;
    if (coordinatesProvided) {
      const toRadians = (degrees) => (degrees * Math.PI) / 180;
      properties = foundProperties
        .map((property) => {
          const [propertyLongitude, propertyLatitude] = property.location?.coordinates || [];
          if (!Number.isFinite(propertyLatitude) || !Number.isFinite(propertyLongitude)) {
            return { ...property, distanceKm: null };
          }
          const latitudeDelta = toRadians(propertyLatitude - lat);
          const longitudeDelta = toRadians(propertyLongitude - lng);
          const a = Math.sin(latitudeDelta / 2) ** 2 +
            Math.cos(toRadians(lat)) * Math.cos(toRadians(propertyLatitude)) *
            Math.sin(longitudeDelta / 2) ** 2;
          return {
            ...property,
            distanceKm: Math.round(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10,
          };
        })
        .sort((left, right) =>
          (left.distanceKm ?? Number.POSITIVE_INFINITY) -
          (right.distanceKm ?? Number.POSITIVE_INFINITY)
        )
        .slice((currentPage - 1) * pageSize, currentPage * pageSize);
    }
    properties = properties.map((property) => {
      const publicProperty = { ...property };
      delete publicProperty.location;
      delete publicProperty.isVerified;
      return publicProperty;
    });

    return res.json({ data: properties, total, page: currentPage, limit: pageSize });
  } catch (error) {
    console.error("Property search failed:", error);
    return res.status(500).json({ message: "Unable to search properties" });
  }
};

export const getProperty = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid property id" });
    }

    const property = await PropertyModel.findOne({
      _id: req.params.id,
      status: "Available",
    }).select("-location").populate("ownerId", "fullname");

    if (!property) return res.status(404).json({ message: "Property not found" });
    const publicProperty = property.toObject();
    delete publicProperty.isVerified;
    return res.json(publicProperty);
  } catch (error) {
    console.error("Property lookup failed:", error);
    return res.status(500).json({ message: "Unable to load property" });
  }
};

export const createProperty = async (req, res) => {
  try {
    if (req.user.role !== "owner" && req.user.role !== "admin") {
      return res.status(403).json({ message: "An owner account is required to publish a listing" });
    }

    if (req.user.role === "owner") {
      const user = await UserModel.findById(req.user.id).select("fullname mobile phoneVerified emailVerified profilePhotoFilename ownerIdentityDocumentStatus");
      const isProfileComplete = Boolean(user?.fullname?.trim())
        && Boolean(user?.mobile?.trim())
        && (user?.phoneVerified === true || user?.emailVerified === true)
        && Boolean(user?.profilePhotoFilename)
        && ["pending", "approved"].includes(user?.ownerIdentityDocumentStatus);

      if (!isProfileComplete) {
        return res.status(403).json({
          message: "Complete your owner profile before publishing a room. Add your name, mobile, live profile photo, and a submitted government ID.",
        });
      }
    }

    const baseUrl = getPropertyImageValidationBaseUrl(req);
    if (!await validateUploadedPropertyImages(req.body.images || [], req.user.id, baseUrl)) {
      return res.status(400).json({ message: "Upload up to five room photos and pass the AI photo check before publishing" });
    }

    const property = await PropertyModel.create({
      ...propertyInput(req.body),
      ownerId: req.user.id,
    });
    return res.status(201).json(property);
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({ message: error.message });
    }
    console.error("Property creation failed:", error);
    return res.status(500).json({ message: "Unable to create property" });
  }
};

export const updateProperty = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid property id" });
    }
    if (req.body.images !== undefined) {
      const baseUrl = getPropertyImageValidationBaseUrl(req);
      if (!await validateUploadedPropertyImages(req.body.images, req.user.id, baseUrl)) {
        return res.status(400).json({ message: "Use room photos uploaded and checked from this owner account" });
      }
    }

    const filter = { _id: req.params.id };
    if (req.user.role !== "admin") filter.ownerId = req.user.id;

    const property = await PropertyModel.findOneAndUpdate(
      filter,
      propertyInput(req.body),
      { new: true, runValidators: true }
    );

    if (!property) return res.status(404).json({ message: "Property not found" });
    return res.json(property);
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({ message: error.message });
    }
    console.error("Property update failed:", error);
    return res.status(500).json({ message: "Unable to update property" });
  }
};

export const deleteProperty = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid property id" });
    }

    const filter = { _id: req.params.id };
    if (req.user.role !== "admin") filter.ownerId = req.user.id;

    const property = await PropertyModel.findOneAndDelete(filter);
    if (!property) return res.status(404).json({ message: "Property not found" });
    await Promise.all([
      InquiryModel.deleteMany({ propertyId: property._id }),
      ReviewModel.deleteMany({ propertyId: property._id }),
      UserModel.updateMany(
        { favorites: property._id },
        { $pull: { favorites: property._id } }
      ),
    ]);
    return res.json({ message: "Property removed" });
  } catch (error) {
    console.error("Property deletion failed:", error);
    return res.status(500).json({ message: "Unable to delete property" });
  }
};

export const getMyProperties = async (req, res) => {
  try {
    const properties = await PropertyModel.find({ ownerId: req.user.id })
      .sort({ createdAt: -1 })
      .lean();
    properties.forEach((property) => delete property.isVerified);
    return res.json(properties);
  } catch (error) {
    console.error("Owner properties lookup failed:", error);
    return res.status(500).json({ message: "Unable to load your listings" });
  }
};
