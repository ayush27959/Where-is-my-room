import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import multer from "multer";
import mongoose from "mongoose";
import UserModel from "../user/user.model.js";

const maximumDocumentSize = 8 * 1024 * 1024;
const acceptedMimeTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maximumDocumentSize, files: 1 },
});
const envelopePrefix = Buffer.from("OID1");
const ivLength = 12;
const authTagLength = 16;

const getEncryptionKey = () => {
  const encodedKey = process.env.OWNER_ID_ENCRYPTION_KEY;
  if (!encodedKey) return null;
  const key = Buffer.from(encodedKey, "base64");
  if (key.length !== 32 || key.toString("base64") !== encodedKey) {
    throw new Error("OWNER_ID_ENCRYPTION_KEY must be a base64-encoded 32-byte key");
  }
  return key;
};

const detectMimeType = (buffer) => {
  if (buffer.length >= 4 && buffer[0] === 0xff && buffer[1] === 0xd8 &&
      buffer[buffer.length - 2] === 0xff && buffer[buffer.length - 1] === 0xd9) {
    return "image/jpeg";
  }
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  )) {
    return "image/png";
  }
  if (buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" &&
      buffer.toString("ascii", 8, 12) === "WEBP") {
    return "image/webp";
  }
  return null;
};

const encryptDocument = (document, ownerId, documentType, key) => {
  const iv = randomBytes(ivLength);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(`${ownerId}:${documentType}:owner-id-v1`));
  const encrypted = Buffer.concat([cipher.update(document), cipher.final()]);
  return Buffer.concat([envelopePrefix, iv, cipher.getAuthTag(), encrypted]);
};

const decryptDocument = (envelope, ownerId, documentType, key) => {
  const headerLength = envelopePrefix.length + ivLength + authTagLength;
  if (envelope.length < headerLength || !envelope.subarray(0, 4).equals(envelopePrefix)) {
    throw new Error("Stored identity document has an invalid encryption envelope");
  }
  const ivStart = envelopePrefix.length;
  const tagStart = ivStart + ivLength;
  const cipherStart = tagStart + authTagLength;
  const decipher = createDecipheriv("aes-256-gcm", key, envelope.subarray(ivStart, tagStart));
  decipher.setAAD(Buffer.from(`${ownerId}:${documentType}:owner-id-v1`));
  decipher.setAuthTag(envelope.subarray(tagStart, cipherStart));
  return Buffer.concat([decipher.update(envelope.subarray(cipherStart)), decipher.final()]);
};

export const receiveOwnerIdentityDocument = (req, res, next) => {
  upload.single("document")(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({ message: "ID image must be 8 MB or smaller" });
    }
    if (error instanceof multer.MulterError) {
      return res.status(400).json({ message: "Submit one ID image at a time" });
    }
    return next(error);
  });
};

export const submitOwnerIdentityDocument = async (req, res) => {
  if (req.user.role !== "owner") {
    return res.status(403).json({ message: "Only owners can submit an identity document" });
  }
  const { documentType, consent } = req.body;
  if (!["pan", "aadhaar", "voter_id"].includes(documentType)) {
    return res.status(400).json({ message: "Choose PAN, Aadhaar, or Voter ID" });
  }
  if (consent !== "true") {
    return res.status(400).json({ message: "Consent is required to securely store your ID for admin review" });
  }
  if (!req.file || !acceptedMimeTypes.has(req.file.mimetype) ||
      detectMimeType(req.file.buffer) !== req.file.mimetype) {
    return res.status(400).json({ message: "Use a valid JPEG, PNG, or WebP ID image" });
  }

  try {
    const key = getEncryptionKey();
    if (!key) {
      return res.status(503).json({ message: "Secure ID storage is not configured. Contact the site administrator." });
    }
    const user = await UserModel.findById(req.user.id);
    if (!user || !user.status || user.role !== "owner") {
      return res.status(401).json({ message: "Owner account is unavailable" });
    }

    user.ownerIdentityDocumentType = documentType;
    user.ownerIdentityDocumentStatus = "pending";
    user.ownerIdentityDocumentEncrypted = encryptDocument(req.file.buffer, user.id, documentType, key);
    user.ownerIdentityDocumentMimeType = req.file.mimetype;
    user.ownerIdentityDocumentUploadedAt = new Date();
    user.ownerIdentityDocumentReviewedAt = null;
    user.ownerIdentityDocumentReviewedBy = null;
    await user.save();
    return res.status(201).json({
      documentType: user.ownerIdentityDocumentType,
      status: user.ownerIdentityDocumentStatus,
      uploadedAt: user.ownerIdentityDocumentUploadedAt,
      message: "ID submitted securely for admin review",
    });
  } catch (error) {
    console.error("Owner ID submission failed:", error);
    return res.status(500).json({ message: "Unable to submit your ID image" });
  }
};

export const getAdminOwnerIdentityDocuments = async (req, res) => {
  try {
    const documents = await UserModel.find({
      role: "owner",
      ownerIdentityDocumentStatus: { $in: ["pending", "approved", "rejected"] },
    })
      .select("fullname email ownerIdentityDocumentType ownerIdentityDocumentStatus ownerIdentityDocumentUploadedAt ownerIdentityDocumentReviewedAt")
      .sort({ ownerIdentityDocumentStatus: 1, ownerIdentityDocumentUploadedAt: -1 })
      .lean();
    return res.json(documents);
  } catch (error) {
    console.error("Admin owner ID list failed:", error);
    return res.status(500).json({ message: "Unable to load owner ID submissions" });
  }
};

export const getAdminOwnerIdentityDocument = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid owner id" });
  }
  try {
    const key = getEncryptionKey();
    if (!key) {
      return res.status(503).json({ message: "Secure ID storage is not configured" });
    }
    const owner = await UserModel.findOne({
      _id: req.params.id,
      role: "owner",
    }).select("+ownerIdentityDocumentEncrypted +ownerIdentityDocumentMimeType");
    if (!owner || !owner.ownerIdentityDocumentEncrypted) {
      return res.status(404).json({ message: "Owner ID image not found" });
    }
    const image = decryptDocument(
      owner.ownerIdentityDocumentEncrypted,
      owner.id,
      owner.ownerIdentityDocumentType,
      key,
    );
    res.set({
      "Content-Type": owner.ownerIdentityDocumentMimeType,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": "inline",
    });
    return res.send(image);
  } catch (error) {
    console.error("Admin owner ID image lookup failed:", error);
    return res.status(500).json({ message: "Unable to load this owner ID image" });
  }
};

export const updateAdminOwnerIdentityDocument = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid owner id" });
  }
  const { status } = req.body;
  if (!["pending", "approved", "rejected"].includes(status)) {
    return res.status(400).json({ message: "Select a valid ID review status" });
  }
  try {
    const owner = await UserModel.findOneAndUpdate(
      {
        _id: req.params.id,
        role: "owner",
        ownerIdentityDocumentEncrypted: { $ne: null },
      },
      {
        ownerIdentityDocumentStatus: status,
        ownerIdentityDocumentReviewedAt: status === "pending" ? null : new Date(),
        ownerIdentityDocumentReviewedBy: status === "pending" ? null : req.user.id,
      },
      { new: true, runValidators: true },
    ).select("fullname email ownerIdentityDocumentType ownerIdentityDocumentStatus ownerIdentityDocumentUploadedAt ownerIdentityDocumentReviewedAt");
    if (!owner) return res.status(404).json({ message: "Owner ID submission not found" });
    return res.json(owner);
  } catch (error) {
    console.error("Admin owner ID review update failed:", error);
    return res.status(500).json({ message: "Unable to update owner ID review status" });
  }
};
