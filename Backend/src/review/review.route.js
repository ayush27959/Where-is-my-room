import { Router } from "express";
import { AdminUserGuard } from "../middleware/guard.js";
import { createPropertyReview, getPropertyReviews } from "./review.controller.js";

const ReviewRouter = Router();
ReviewRouter.get("/:id", getPropertyReviews);
ReviewRouter.post("/:id", AdminUserGuard, createPropertyReview);

export default ReviewRouter;
