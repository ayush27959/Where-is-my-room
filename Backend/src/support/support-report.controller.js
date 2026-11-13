import mongoose from "mongoose";
import SupportReportModel from "./support-report.model.js";

const categories = new Set(["fraud", "safety", "crime", "other"]);
const reportStatuses = new Set(["new", "reviewing", "resolved", "no_action"]);

export const createSupportReport = async (req, res) => {
  const {
    category,
    details,
    listingUrl = "",
    reportedAccountContact = "",
    reporterContact = "",
  } = req.body;
  if (!categories.has(category)) {
    return res.status(400).json({ message: "Choose a valid report category" });
  }
  if (typeof details !== "string" || details.trim().length < 20 || details.trim().length > 4000) {
    return res.status(400).json({ message: "Describe what happened in 20 to 4,000 characters" });
  }
  for (const [field, value, maximumLength, label] of [
    ["listingUrl", listingUrl, 500, "Listing link"],
    ["reportedAccountContact", reportedAccountContact, 160, "Reported account contact"],
    ["reporterContact", reporterContact, 160, "Your contact"],
  ]) {
    if (typeof value !== "string" || value.trim().length > maximumLength) {
      return res.status(400).json({ message: `${label} must be ${maximumLength} characters or fewer` });
    }
  }
  if (listingUrl.trim()) {
    try {
      const parsedUrl = new URL(listingUrl.trim());
      if (!["http:", "https:"].includes(parsedUrl.protocol)) throw new Error("Unsupported URL protocol");
    } catch {
      return res.status(400).json({ message: "Enter a valid HTTP or HTTPS listing link" });
    }
  }
  try {
    const report = await SupportReportModel.create({
      category,
      details: details.trim(),
      listingUrl: listingUrl.trim(),
      reportedAccountContact: reportedAccountContact.trim(),
      reporterContact: reporterContact.trim(),
    });
    return res.status(201).json({
      reportId: report.id,
      message: "Your report has been sent to the admin team",
    });
  } catch (error) {
    console.error("Support report submission failed:", error);
    return res.status(500).json({ message: "Unable to submit your report right now" });
  }
};

export const getAdminSupportReports = async (_req, res) => {
  try {
    const reports = await SupportReportModel.find()
      .populate("reviewedBy", "fullname email")
      .sort({ createdAt: -1 })
      .limit(500)
      .lean();
    return res.json(reports);
  } catch (error) {
    console.error("Admin support reports lookup failed:", error);
    return res.status(500).json({ message: "Unable to load support reports" });
  }
};

export const updateAdminSupportReport = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid report id" });
  }
  const { status } = req.body;
  if (!reportStatuses.has(status)) {
    return res.status(400).json({ message: "Choose a valid report status" });
  }
  try {
    const report = await SupportReportModel.findByIdAndUpdate(
      req.params.id,
      {
        status,
        reviewedAt: status === "new" ? null : new Date(),
        reviewedBy: status === "new" ? null : req.user.id,
      },
      { new: true, runValidators: true },
    ).populate("reviewedBy", "fullname email");
    if (!report) return res.status(404).json({ message: "Support report not found" });
    return res.json(report);
  } catch (error) {
    console.error("Admin support report update failed:", error);
    return res.status(500).json({ message: "Unable to update support report" });
  }
};
