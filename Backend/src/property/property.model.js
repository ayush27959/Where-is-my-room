import mongoose from "mongoose";

const { Schema, model } = mongoose;

const PointSchema = new Schema({
  type: {
    type: String,
    enum: ["Point"],
    default: "Point",
  },
  coordinates: {
    type: [Number],
    default: undefined,
    validate: {
      validator: (coordinates) =>
        coordinates?.length === 2 &&
        Number.isFinite(coordinates[0]) &&
        Number.isFinite(coordinates[1]) &&
        coordinates[0] >= -180 &&
        coordinates[0] <= 180 &&
        coordinates[1] >= -90 &&
        coordinates[1] <= 90,
      message: "Location must contain valid longitude and latitude coordinates",
    },
  },
}, { _id: false });

const PropertySchema = new Schema({
  ownerId: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 120,
  },
  description: {
    type: String,
    required: true,
    trim: true,
    maxlength: 3000,
  },
  propertyType: {
    type: String,
    required: true,
    enum: ["PG", "Room", "Flat"],
    index: true,
  },
  city: {
    type: String,
    required: true,
    trim: true,
    index: true,
  },
  state: {
    type: String,
    trim: true,
    default: "",
    index: true,
  },
  locality: {
    type: String,
    required: true,
    trim: true,
    index: true,
  },
  postalCode: {
    type: String,
    trim: true,
    match: [/^(?:\d{6})?$/, "Postal code must contain 6 digits"],
    default: "",
    index: true,
  },
  location: {
    type: PointSchema,
    default: undefined,
  },
  address: {
    type: String,
    trim: true,
    default: "",
  },
  monthlyRent: {
    type: Number,
    required: true,
    min: 0,
  },
  securityDeposit: {
    type: Number,
    default: 0,
    min: 0,
  },
  bedrooms: {
    type: Number,
    default: 1,
    min: 1,
  },
  furnishing: {
    type: String,
    enum: ["Furnished", "Semi-furnished", "Unfurnished"],
    default: "Furnished",
  },
  availableFrom: {
    type: Date,
  },
  amenities: {
    type: [String],
    default: [],
  },
  images: {
    type: [String],
    default: [],
  },
  contactPhone: {
    type: String,
    trim: true,
    default: "",
  },
  status: {
    type: String,
    enum: ["Available", "Rented"],
    default: "Available",
    index: true,
  },
  isDemo: {
    type: Boolean,
    default: false,
    index: true,
  },
}, { timestamps: true });

PropertySchema.index({ city: 1, propertyType: 1, monthlyRent: 1, status: 1 });
PropertySchema.index({ location: "2dsphere" });

const PropertyModel = model("Property", PropertySchema);
export default PropertyModel;
