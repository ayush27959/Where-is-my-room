import { Router } from "express";
import { AdminUserGuard } from "../middleware/guard.js";
import {
  createVisitRequest,
  getMyVisitRequests,
  getReceivedVisitRequests,
  updateVisitRequestStatus,
} from "./visit.controller.js";

const VisitRouter = Router();
VisitRouter.use(AdminUserGuard);
VisitRouter.post("/", createVisitRequest);
VisitRouter.get("/mine", getMyVisitRequests);
VisitRouter.get("/received", getReceivedVisitRequests);
VisitRouter.patch("/:id", updateVisitRequestStatus);

export default VisitRouter;
