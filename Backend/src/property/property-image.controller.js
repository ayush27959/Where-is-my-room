import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import multer from "multer";
import PropertyModel from "./property.model.js";
import {
  deletePropertyImageFromCloudinary,
  getOwnedCloudinaryImagePublicId,
  getOwnedUploadedImagePath,
  getPublicApiBaseUrl,
  propertyImagesDirectory,
  uploadPropertyImageToCloudinary,
  validatePropertyImageStorageConfiguration,
} from "./property-image.utils.js";

const maximumImageSize = 5 * 1024 * 1024;
const minimumCheckInterval = 1000;
const recentPhotoChecks = new Map();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maximumImageSize, files: 1 },
});

export const receivePropertyImage = (req, res, next) => {
  upload.single("image")(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({ message: "Each room photo must be 5 MB or smaller" });
    }
    if (error instanceof multer.MulterError) {
      return res.status(400).json({ message: "Upload one room photo at a time" });
    }
    return next(error);
  });
};

const getImageExtension = (buffer, mimeType) => {
  if (mimeType === "image/jpeg" &&
    buffer.length >= 3 &&
    buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "jpg";
  if (mimeType === "image/png" &&
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (mimeType === "image/webp" &&
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP") return "webp";
  return null;
};

export const uploadPropertyImage = async (req, res) => {
  if (!["owner", "admin"].includes(req.user.role)) {
    return res.status(403).json({ message: "An owner account is required to upload listing photos" });
  }
  if (!req.file) return res.status(400).json({ message: "Choose a photo to upload" });
  if (req.body.consent !== "true") {
    return res.status(400).json({ message: "Confirm consent before sending this photo for AI checking" });
  }

  let storageMode;
  let baseUrl;
  try {
    storageMode = validatePropertyImageStorageConfiguration();
    if (storageMode === "local") baseUrl = getPublicApiBaseUrl(req);
  } catch (error) {
    console.error("Room photo storage configuration is invalid:", error.message);
    return res.status(503).json({
      message: storageMode === "cloudinary"
        ? "Cloudinary photo storage is not configured. Add its credentials to the backend environment."
        : "Photo storage is not configured correctly.",
    });
  }

  const extension = getImageExtension(req.file.buffer, req.file.mimetype);
  if (!extension) {
    return res.status(400).json({ message: "Upload a genuine JPEG, PNG, or WebP image file" });
  }

  const apiUser = process.env.SIGHTENGINE_API_USER;
  const apiSecret = process.env.SIGHTENGINE_API_SECRET;
  if (!apiUser || !apiSecret) {
    return res.status(503).json({
      message: "AI photo checking is not configured yet. Add Sightengine credentials to Backend/.env and try again.",
    });
  }

  const now = Date.now();
  for (const [ownerId, checkedAt] of recentPhotoChecks) {
    if (now - checkedAt > 60000) recentPhotoChecks.delete(ownerId);
  }
  const previousCheck = recentPhotoChecks.get(String(req.user.id));
  if (previousCheck && now - previousCheck < minimumCheckInterval) {
    return res.status(429).json({ message: "Please wait a moment before checking another photo" });
  }
  recentPhotoChecks.set(String(req.user.id), now);

  let generatedScore;
  try {
    const form = new FormData();
    form.set("media", new Blob([req.file.buffer], { type: req.file.mimetype }), `room-photo.${extension}`);
    form.set("models", "genai");
    form.set("api_user", apiUser);
    form.set("api_secret", apiSecret);

    const response = await fetch("https://api.sightengine.com/1.0/check.json", {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) {
      throw new Error(`Sightengine returned HTTP ${response.status}`);
    }

    const result = await response.json();
    if (
      result.status !== "success" ||
      !Number.isFinite(result.type?.ai_generated) ||
      result.type.ai_generated < 0 ||
      result.type.ai_generated > 1
    ) {
      throw new Error("Sightengine returned an invalid AI-image score");
    }
    generatedScore = result.type.ai_generated;
  } catch (error) {
    console.error("Room photo authenticity check failed:", error.message);
    return res.status(502).json({
      message: "The AI photo check is unavailable right now. Please try uploading this room photo again later.",
    });
  }

  const rejectionThreshold = 0.8;
  if (generatedScore >= rejectionThreshold) {
    return res.status(422).json({
      message: "This photo looks likely to be AI-generated. Please try again with a genuine photo of your room.",
    });
  }

  const filename = `${req.user.id}-${randomUUID()}.${extension}`;
  let url;
  if (storageMode === "cloudinary") {
    try {
      url = await uploadPropertyImageToCloudinary({
        buffer: req.file.buffer,
        mimeType: req.file.mimetype,
        ownerId: String(req.user.id),
        publicId: `property-rooms/${filename.slice(0, filename.lastIndexOf("."))}`,
      });
    } catch (error) {
      console.error("Room photo could not be saved to Cloudinary:", error.message);
      return res.status(502).json({ message: "Photo passed the check but could not be saved to cloud storage. Please retry." });
    }
  } else {
    try {
      await mkdir(propertyImagesDirectory, { recursive: true });
      await writeFile(join(propertyImagesDirectory, filename), req.file.buffer, { flag: "wx" });
      url = `${baseUrl}/uploads/${filename}`;
    } catch (error) {
      console.error("Room photo could not be saved:", error.message);
      return res.status(500).json({ message: "Photo passed the check but could not be saved. Please retry." });
    }
  }

  return res.status(201).json({
    url,
    aiGeneratedScore: generatedScore,
    message: "Photo passed the AI-generated image check.",
  });
};

export const deletePropertyImage = async (req, res) => {
  if (!["owner", "admin"].includes(req.user.role)) {
    return res.status(403).json({ message: "An owner account is required to manage listing photos" });
  }

  const imageUrl = req.body?.url;
  const cloudinaryPublicId = getOwnedCloudinaryImagePublicId(imageUrl, String(req.user.id));
  let imagePath;
  if (!cloudinaryPublicId) {
    let baseUrl;
    try {
      baseUrl = getPublicApiBaseUrl(req);
    } catch (error) {
      console.error("Public API URL configuration is invalid:", error.message);
      return res.status(500).json({ message: "Photo upload URL is not configured correctly" });
    }

    imagePath = getOwnedUploadedImagePath(imageUrl, req.user.id, baseUrl);
    if (!imagePath) {
      return res.status(400).json({ message: "Choose a photo uploaded from this owner account" });
    }
  }

  try {
    const listingUsesImage = await PropertyModel.exists({
      ownerId: req.user.id,
      images: imageUrl,
    });
    if (listingUsesImage) {
      return res.status(409).json({ message: "This photo is already used by a listing" });
    }
    if (cloudinaryPublicId) {
      const result = await deletePropertyImageFromCloudinary(cloudinaryPublicId);
      if (result.result !== "ok") return res.status(404).json({ message: "Uploaded photo was not found" });
      return res.json({ message: "Uploaded photo removed" });
    }
    await unlink(imagePath);
    return res.json({ message: "Uploaded photo removed" });
  } catch (error) {
    if (error.code === "ENOENT") return res.status(404).json({ message: "Uploaded photo was not found" });
    console.error("Room photo could not be removed:", error.message);
    return res.status(cloudinaryPublicId ? 502 : 500).json({ message: "Unable to remove this photo" });
  }
};
