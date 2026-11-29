import express from "express";
import dotenv from "dotenv";
import mongoose from "mongoose";
import cookieParser from 'cookie-parser';
import cors from "cors";
import morgan from "morgan";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { propertyImagesDirectory } from "./property/property-image.utils.js";

// Routes Imports
import userRouter from "./user/user.routes.js";
import PropertyRouter from "./property/property.route.js";
import InquiryRouter from "./inquiry/inquiry.route.js";
import NotificationRouter from "./notification/notification.route.js";
import ReviewRouter from "./review/review.route.js";
import AdminRouter from "./admin/admin.route.js";
import LocationRouter from "./location/location.route.js";
import AssistantRouter from "./assistant/assistant.route.js";
import BookingRouter from "./booking/booking.route.js";
import VisitRouter from "./visit/visit.route.js";
import SupportRouter from "./support/support-report.routes.js";

dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.url)), "../.env") });

const app = express();

app.set("trust proxy", true);
app.use(cookieParser());

// ✅ Dynamic CORS Setup: अब यह वेंसल के सभी Preview और Main लिंक्स को ऑटोमैटिकली अलाउ करेगा
app.use(cors({
  origin: function (origin, callback) {
    // बिना ऑरिजिन (जैसे Postman) या लोकलहोस्ट या कोई भी वेंसल सबडोमेन (.vercel.app) हो तो अलाउ करें
    if (
      !origin ||
      origin.startsWith("http://localhost") ||
      origin.startsWith("http://127.0.0.1") ||
      origin === "https://localhost" ||
      origin.endsWith(".vercel.app")
    ) {
      callback(null, true);
    } else {
      callback(new Error("Not allowed by CORS"));
    }
  },
  credentials: true,
}));

app.use(morgan('dev'));
app.use(express.json()); // ✅ important
app.use(express.urlencoded({ extended: false })); // ✅ important
app.use("/uploads/profile-photos", (_req, res) => res.sendStatus(404));
app.use("/uploads", express.static(propertyImagesDirectory, {
  dotfiles: "deny",
  index: false,
  maxAge: "1d",
}));

// Routes
app.use("/api/user", userRouter);
app.use("/api/properties", PropertyRouter);
app.use("/api/inquiries", InquiryRouter);
app.use("/api/notifications", NotificationRouter);
app.use("/api/reviews", ReviewRouter);
app.use("/api/admin", AdminRouter);
app.use("/api/location", LocationRouter);
app.use("/api/assistant", AssistantRouter);
app.use("/api/bookings", BookingRouter);
app.use("/api/visits", VisitRouter);
app.use("/api/support", SupportRouter);

const startServer = async () => {
  if (!process.env.DB_URL) {
    console.error("Database connection failed: DB_URL is not configured in Backend/.env");
    process.exit(1);
  }

  try {
    await mongoose.connect(process.env.DB_URL, {
      dbName: "where-is-my-room",
      serverSelectionTimeoutMS: 10000,
    });
    console.log("Database connected");
    app.listen(3030, () => {
      console.log("Server is running on port 3030");
    });
  } catch (error) {
    const detail = String(error.message || error).replace(process.env.DB_URL, "<DB_URL>");
    console.error("Database connection failed:", detail);
    process.exit(1);
  }
};

startServer();