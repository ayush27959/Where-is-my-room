import { Router } from "express";
import { askRoomAssistant } from "./assistant.controller.js";

const AssistantRouter = Router();

AssistantRouter.post("/chat", askRoomAssistant);

export default AssistantRouter;
