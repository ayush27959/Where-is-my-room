import mongoose from "mongoose";

const { Schema, model } = mongoose;

const ReviewSchema = new Schema({
  propertyId: {
    type: Schema.Types.ObjectId,
    ref: "Property",
    required: true,
    index: true,
  },
  reviewerId: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  ownerId: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  rating: {
    type: Number,
    required: true,
    min: 1,
    max: 5,
  },
  comment: {
    type: String,
    required: true,
    trim: true,
    maxlength: 1000,
  },
  verifiedStay: {
    type: Boolean,
    default: false,
  },
}, { timestamps: true });

ReviewSchema.index({ propertyId: 1, reviewerId: 1 }, { unique: true });

const ReviewModel = model("Review", ReviewSchema);
export default ReviewModel;
