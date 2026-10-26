import { Router } from "express";
import {
  createProperty,
  deleteProperty,
  getMyProperties,
  getProperty,
  listProperties,
  updateProperty,
} from "./property.controller.js";
import {
  deletePropertyImage,
  receivePropertyImage,
  uploadPropertyImage,
} from "./property-image.controller.js";
import { AdminUserGuard } from "../middleware/guard.js";

const PropertyRouter = Router();

PropertyRouter.get("/", listProperties);
PropertyRouter.get("/mine", AdminUserGuard, getMyProperties);
PropertyRouter.post("/images", AdminUserGuard, receivePropertyImage, uploadPropertyImage);
PropertyRouter.delete("/images", AdminUserGuard, deletePropertyImage);
PropertyRouter.post("/", AdminUserGuard, createProperty);
PropertyRouter.get("/:id", getProperty);
PropertyRouter.put("/:id", AdminUserGuard, updateProperty);
PropertyRouter.delete("/:id", AdminUserGuard, deleteProperty);

export default PropertyRouter;
