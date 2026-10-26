import mongoose from "mongoose";

const { Schema, model } = mongoose;

const InquirySchema = new Schema({
  propertyId: {
    type: Schema.Types.ObjectId,
    ref: "Property",
    required: true,
    index: true,
  },
  requesterId: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  ownerId: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  message: {
    type: String,
    required: true,
    trim: true,
    maxlength: 1200,
  },
  status: {
    type: String,
    enum: ["New", "Responded", "Accepted", "Declined"],
    default: "New",
    index: true,
  },
}, { timestamps: true });

const InquiryModel = model("Inquiry", InquirySchema);
export default InquiryModel;
