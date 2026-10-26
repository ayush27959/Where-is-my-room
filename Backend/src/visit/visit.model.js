import mongoose from "mongoose";

const { Schema, model } = mongoose;

const VisitSchema = new Schema({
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
  scheduledAt: {
    type: Date,
    required: true,
  },
  message: {
    type: String,
    trim: true,
    maxlength: 500,
    default: "",
  },
  status: {
    type: String,
    enum: ["Pending", "Confirmed", "Declined"],
    default: "Pending",
    index: true,
  },
}, { timestamps: true });

VisitSchema.index(
  { ownerId: 1, scheduledAt: 1 },
  { unique: true, partialFilterExpression: { status: "Confirmed" } },
);

const VisitModel = model("Visit", VisitSchema);
export default VisitModel;
