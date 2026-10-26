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
AdminRouter.delete("/reviews/:id", deleteAdminReview);

export default AdminRouter;
