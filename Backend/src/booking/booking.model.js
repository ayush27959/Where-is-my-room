import mongoose from "mongoose";

const { Schema, model } = mongoose;

const BookingSchema = new Schema({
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
    trim: true,
    maxlength: 1000,
    default: "",
  },
  status: {
    type: String,
    enum: ["Pending", "Accepted", "Declined"],
    default: "Pending",
    index: true,
  },
  payment: {
    type: new Schema({
      amount: { type: Number, default: 500 },
      method: { type: String, enum: ["upi", "card", "net_banking"] },
      status: { type: String, enum: ["simulated"], default: "simulated" },
    }, { _id: false }),
    default: undefined,
  },
}, { timestamps: true });

const BookingModel = model("Booking", BookingSchema);
export default BookingModel;
