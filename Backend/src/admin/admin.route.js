import { Router } from "express";
import { AdminGuard } from "../middleware/guard.js";
import {
  deleteAdminInquiry,
  deleteAdminReview,
  getAdminInquiries,
  getAdminOverview,
  getAdminProperties,
  getAdminReviews,
  getOwnerVerificationRequests,
  updateAdminProperty,
  updateOwnerVerification,
} from "./admin.controller.js";
import { deleteProperty } from "../property/property.controller.js";
import { updateInquiryStatus } from "../inquiry/inquiry.controller.js";
import {
  getAdminOwnerIdentityDocument,
  getAdminOwnerIdentityDocuments,
  updateAdminOwnerIdentityDocument,
} from "../identity/owner-id-document.controller.js";
import {
  getAdminSupportReports,
  updateAdminSupportReport,
} from "../support/support-report.controller.js";

const AdminRouter = Router();
AdminRouter.use(AdminGuard);
AdminRouter.get("/overview", getAdminOverview);
AdminRouter.get("/properties", getAdminProperties);
AdminRouter.patch("/properties/:id", updateAdminProperty);
AdminRouter.delete("/properties/:id", deleteProperty);
AdminRouter.get("/inquiries", getAdminInquiries);
AdminRouter.patch("/inquiries/:id", updateInquiryStatus);
AdminRouter.delete("/inquiries/:id", deleteAdminInquiry);
AdminRouter.get("/reviews", getAdminReviews);
AdminRouter.get("/owner-verification", getOwnerVerificationRequests);
AdminRouter.patch("/owner-verification/:id", updateOwnerVerification);
AdminRouter.get("/owner-identity-documents", getAdminOwnerIdentityDocuments);
AdminRouter.get("/owner-identity-documents/:id/image", getAdminOwnerIdentityDocument);
AdminRouter.patch("/owner-identity-documents/:id", updateAdminOwnerIdentityDocument);
AdminRouter.get("/support/reports", getAdminSupportReports);
AdminRouter.patch("/support/reports/:id", updateAdminSupportReport);
AdminRouter.delete("/reviews/:id", deleteAdminReview);

export default AdminRouter;
