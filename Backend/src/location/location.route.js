import { Router } from "express";
import {
  lookupPostalCode,
  lookupPostalCodeByCoordinates,
} from "./location.controller.js";

const LocationRouter = Router();

LocationRouter.get("/pincode/:pincode", lookupPostalCode);
LocationRouter.get("/pincode", lookupPostalCodeByCoordinates);

export default LocationRouter;
