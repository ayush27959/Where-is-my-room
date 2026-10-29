import { Router } from "express";
import { createSupportReport } from "./support-report.controller.js";

const supportRouter = Router();
supportRouter.post("/reports", createSupportReport);

export default supportRouter;
