import { Router } from "express";
import { AdminUserGuard } from "../middleware/guard.js";
import {
  createBookingRequest,
  getAllBookingRequests,
  getMyBookingRequests,
  getReceivedBookingRequests,
  updateBookingRequestStatus,
} from "./booking.controller.js";

const BookingRouter = Router();
BookingRouter.use(AdminUserGuard);
BookingRouter.post("/", createBookingRequest);
BookingRouter.get("/mine", getMyBookingRequests);
BookingRouter.get("/received", getReceivedBookingRequests);
BookingRouter.patch("/:id", updateBookingRequestStatus);
BookingRouter.get("/admin", (req, res, next) => {
  if (req.user.role !== "admin") {
    return res.status(403).json({ message: "Administrator access is required" });
  }
  return next();
}, getAllBookingRequests);

export default BookingRouter;
