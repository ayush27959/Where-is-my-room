import { Router } from "express";
import { AdminUserGuard } from "../middleware/guard.js";
import {
  createInquiry,
  getMyInquiries,
  getReceivedInquiries,
  updateInquiryStatus,
} from "./inquiry.controller.js";

const InquiryRouter = Router();

InquiryRouter.use(AdminUserGuard);
InquiryRouter.post("/", createInquiry);
InquiryRouter.get("/mine", getMyInquiries);
InquiryRouter.get("/received", getReceivedInquiries);
InquiryRouter.patch("/:id", updateInquiryStatus);

export default InquiryRouter;
