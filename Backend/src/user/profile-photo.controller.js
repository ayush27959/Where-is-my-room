import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import multer from "multer";
import UserModel from "./user.model.js";
import { propertyImagesDirectory } from "../property/property-image.utils.js";

const profilePhotosDirectory = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../private_uploads/profile-photos",
);
const legacyProfilePhotosDirectory = join(propertyImagesDirectory, "profile-photos");
const maximumPhotoSize = 2 * 1024 * 1024;
const isOwnerPhotoFilename = (filename, ownerId) =>
  typeof filename === "string" &&
  new RegExp(`^${ownerId}-[a-f\\d]{8}-[a-f\\d]{4}-[a-f\\d]{4}-[a-f\\d]{4}-[a-f\\d]{12}\\.jpg$`, "i").test(filename);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maximumPhotoSize, files: 1 },
});

export const receiveProfilePhoto = (req, res, next) => {
  upload.single("photo")(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({ message: "Profile photo must be 2 MB or smaller" });
    }
    if (error instanceof multer.MulterError) {
      return res.status(400).json({ message: "Capture one profile photo at a time" });
    }
    return next(error);
  });
};

const isJpeg = (buffer) =>
  buffer?.length >= 4 &&
  buffer[0] === 0xff &&
  buffer[1] === 0xd8 &&
  buffer[buffer.length - 2] === 0xff &&
  buffer[buffer.length - 1] === 0xd9;

export const saveLiveProfilePhoto = async (req, res) => {
  if (req.user.role !== "owner") {
    return res.status(403).json({ message: "Only owners can set an owner profile photo" });
  }
  if (req.body.consent !== "true") {
    return res.status(400).json({ message: "Consent is required to save your profile photo" });
  }
  if (!req.file || req.file.mimetype !== "image/jpeg" || !isJpeg(req.file.buffer)) {
    return res.status(400).json({ message: "Capture a profile photo using the live camera" });
  }

  let filename;
  try {
    const user = await UserModel.findById(req.user.id).select("+profilePhotoFilename");
    if (!user || !user.status) return res.status(401).json({ message: "Account is unavailable" });

    filename = `${user._id}-${randomUUID()}.jpg`;
    await mkdir(profilePhotosDirectory, { recursive: true });
    await writeFile(join(profilePhotosDirectory, filename), req.file.buffer, { flag: "wx" });

    const previousFilename = user.profilePhotoFilename;
    user.profilePhotoFilename = filename;
    await user.save();
    if (previousFilename && previousFilename !== filename && isOwnerPhotoFilename(previousFilename, user.id)) {
      for (const directory of [profilePhotosDirectory, legacyProfilePhotosDirectory]) {
        try {
          await unlink(join(directory, previousFilename));
        } catch (error) {
          if (error.code !== "ENOENT") {
            console.error("Previous owner profile photo could not be removed:", error.message);
          }
        }
      }
    }
    return res.json({ profilePhotoAvailable: true, message: "Live profile photo saved" });
  } catch (error) {
    if (filename) {
      try {
        await unlink(join(profilePhotosDirectory, filename));
      } catch (cleanupError) {
        if (cleanupError.code !== "ENOENT") {
          console.error("Uncommitted owner profile photo could not be removed:", cleanupError.message);
        }
      }
    }
    console.error("Owner profile photo save failed:", error);
    return res.status(500).json({ message: "Unable to save the live profile photo" });
  }
};

export const getLiveProfilePhoto = async (req, res) => {
  if (req.user.role !== "owner") {
    return res.status(403).json({ message: "Only owners can view an owner profile photo" });
  }
  try {
    const user = await UserModel.findById(req.user.id).select("+profilePhotoFilename");
    if (!user || !user.status) return res.status(401).json({ message: "Account is unavailable" });
    if (!user.profilePhotoFilename) return res.status(404).json({ message: "No profile photo has been saved" });
    if (!isOwnerPhotoFilename(user.profilePhotoFilename, user.id)) {
      return res.status(404).json({ message: "Profile photo was not found" });
    }

    let photo;
    try {
      photo = await readFile(join(profilePhotosDirectory, user.profilePhotoFilename));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      photo = await readFile(join(legacyProfilePhotosDirectory, user.profilePhotoFilename));
    }
    res.set({
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    });
    return res.send(photo);
  } catch (error) {
    if (error.code === "ENOENT") return res.status(404).json({ message: "Profile photo was not found" });
    console.error("Owner profile photo lookup failed:", error);
    return res.status(500).json({ message: "Unable to load the profile photo" });
  }
};
