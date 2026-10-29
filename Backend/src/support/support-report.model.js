import { model, Schema } from "mongoose";

const supportReportSchema = new Schema({
  category: {
    type: String,
    enum: ["fraud", "safety", "crime", "other"],
    required: true,
  },
  details: {
    type: String,
    required: true,
    trim: true,
    minlength: 20,
    maxlength: 4000,
  },
  listingUrl: {
    type: String,
    trim: true,
    maxlength: 500,
    default: "",
  },
  reportedAccountContact: {
    type: String,
    trim: true,
    maxlength: 160,
    default: "",
  },
  reporterContact: {
    type: String,
    trim: true,
    maxlength: 160,
    default: "",
  },
  status: {
    type: String,
    enum: ["new", "reviewing", "resolved", "no_action"],
    default: "new",
  },
  reviewedAt: {
    type: Date,
    default: null,
  },
  reviewedBy: {
    type: Schema.Types.ObjectId,
    ref: "User",
    default: null,
  },
}, { timestamps: true });

const SupportReportModel = model("SupportReport", supportReportSchema);
export default SupportReportModel;
