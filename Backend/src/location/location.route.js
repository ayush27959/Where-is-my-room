import { Router } from "express";
import { lookupPostalCode } from "./location.controller.js";

const LocationRouter = Router();

LocationRouter.get("/pincode/:pincode", lookupPostalCode);

export default LocationRouter;
