import { createHash } from "node:crypto";
import { access } from "node:fs/promises";
import { constants } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const propertyImagesDirectory = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../uploads",
);

export const getPropertyImageStorageMode = () => {
  const mode = process.env.PROPERTY_IMAGE_STORAGE?.trim().toLowerCase() || "local";
  if (!["local", "cloudinary"].includes(mode)) {
    throw new Error("PROPERTY_IMAGE_STORAGE must be either local or cloudinary");
  }
  return mode;
};

const getCloudinaryCredentials = () => {
  const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: apiSecret } = process.env;
  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error("Configure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET");
  }
  if (!/^[a-zA-Z0-9_-]+$/.test(cloudName)) {
    throw new Error("CLOUDINARY_CLOUD_NAME is invalid");
  }
  return { cloudName, apiKey, apiSecret };
};

export const validatePropertyImageStorageConfiguration = () => {
  const mode = getPropertyImageStorageMode();
  if (mode === "cloudinary") getCloudinaryCredentials();
  return mode;
};

const createCloudinarySignature = (params, apiSecret) => {
  const serializedParams = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  return createHash("sha1").update(`${serializedParams}${apiSecret}`).digest("hex");
};

const requestCloudinary = async (url, form) => {
  const response = await fetch(url, {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(20000),
  });
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error(`Cloudinary returned an invalid response (HTTP ${response.status})`);
  }
  if (!response.ok) {
    throw new Error(result.error?.message || `Cloudinary returned HTTP ${response.status}`);
  }
  return result;
};

export const uploadPropertyImageToCloudinary = async ({ buffer, mimeType, ownerId, publicId }) => {
  const { cloudName, apiKey, apiSecret } = getCloudinaryCredentials();
  const timestamp = Math.floor(Date.now() / 1000);
  const params = { public_id: publicId, timestamp };
  const form = new FormData();
  form.set("file", new Blob([buffer], { type: mimeType }));
  form.set("api_key", apiKey);
  form.set("public_id", publicId);
  form.set("timestamp", String(timestamp));
  form.set("signature", createCloudinarySignature(params, apiSecret));

  const result = await requestCloudinary(
    `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    form,
  );
  const publicUrl = result.secure_url;
  if (typeof publicUrl !== "string" ||
    getOwnedCloudinaryImagePublicId(publicUrl, ownerId) !== publicId) {
    throw new Error("Cloudinary returned an unexpected room photo URL");
  }
  return publicUrl;
};

export const deletePropertyImageFromCloudinary = async (publicId) => {
  const { cloudName, apiKey, apiSecret } = getCloudinaryCredentials();
  const timestamp = Math.floor(Date.now() / 1000);
  const params = { public_id: publicId, timestamp };
  const form = new FormData();
  form.set("api_key", apiKey);
  form.set("public_id", publicId);
  form.set("timestamp", String(timestamp));
  form.set("signature", createCloudinarySignature(params, apiSecret));

  return requestCloudinary(
    `https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`,
    form,
  );
};

const isLoopbackHost = (hostname) => ["localhost", "127.0.0.1", "::1"].includes(hostname.toLowerCase());

export const getPublicApiBaseUrl = (req) => {
  const configuredUrl = process.env.PUBLIC_API_URL?.trim();
  const forwardedProto = Array.isArray(req.headers["x-forwarded-proto"])
    ? req.headers["x-forwarded-proto"][0]
    : req.headers["x-forwarded-proto"];
  const forwardedHost = Array.isArray(req.headers["x-forwarded-host"])
    ? req.headers["x-forwarded-host"][0]
    : req.headers["x-forwarded-host"];
  const protocol = (forwardedProto || req.protocol).split(",")[0].trim() || req.protocol;
  const host = (forwardedHost || req.get("host") || "localhost").split(",")[0].trim();
  const inferredUrl = `${protocol}://${host}`;
  const urlToValidate = configuredUrl || inferredUrl;

  const hostname = (req.hostname || "localhost").toLowerCase();
  if (!configuredUrl && !["localhost", "127.0.0.1", "::1"].includes(hostname)) {
    throw new Error("PUBLIC_API_URL is required outside local development");
  }

  const parsedUrl = new URL(urlToValidate);
  if (configuredUrl && isLoopbackHost(parsedUrl.hostname) && !isLoopbackHost(hostname)) {
    throw new Error("PUBLIC_API_URL must use the public backend origin outside local development");
  }
  if (
    !["http:", "https:"].includes(parsedUrl.protocol) ||
    parsedUrl.pathname !== "/" ||
    parsedUrl.search ||
    parsedUrl.hash ||
    parsedUrl.username ||
    parsedUrl.password
  ) {
    throw new Error("PUBLIC_API_URL must be an HTTP or HTTPS origin without credentials or a path");
  }
  return parsedUrl.origin;
};

export const getPropertyImageValidationBaseUrl = (req) => {
  const mode = getPropertyImageStorageMode();
  if (mode === "local" || process.env.PUBLIC_API_URL?.trim()) {
    return getPublicApiBaseUrl(req);
  }
  return null;
};

const getUploadedImageFilename = (imageUrl, ownerId, baseUrl) => {
  if (typeof imageUrl !== "string" || !baseUrl) return null;

  try {
    const url = new URL(imageUrl);
    const expectedOrigin = new URL(baseUrl).origin;
    if (url.origin !== expectedOrigin || url.search || url.hash) return null;

    const match = url.pathname.match(/^\/uploads\/([a-f\d]{24}-[a-f\d-]{36}\.(?:jpg|png|webp))$/i);
    if (!match || !match[1].startsWith(`${ownerId}-`)) return null;
    return match[1];
  } catch {
    return null;
  }
};

export const getOwnedCloudinaryImagePublicId = (imageUrl, ownerId) => {
  if (typeof imageUrl !== "string" || !process.env.CLOUDINARY_CLOUD_NAME) return null;

  try {
    const url = new URL(imageUrl);
    if (url.protocol !== "https:" || url.hostname !== "res.cloudinary.com" || url.search || url.hash) {
      return null;
    }

    const match = url.pathname.match(
      /^\/([a-zA-Z0-9_-]+)\/image\/upload\/(?:v\d+\/)?property-rooms\/([a-f\d]{24}-[a-f\d-]{36})\.(?:jpg|png|webp)$/i,
    );
    if (
      !match ||
      match[1] !== process.env.CLOUDINARY_CLOUD_NAME ||
      !match[2].startsWith(`${ownerId}-`)
    ) {
      return null;
    }
    return `property-rooms/${match[2]}`;
  } catch {
    return null;
  }
};

export const validateUploadedPropertyImages = async (images, ownerId, baseUrl) => {
  if (!Array.isArray(images) || images.length > 5) return false;

  for (const imageUrl of images) {
    if (getOwnedCloudinaryImagePublicId(imageUrl, String(ownerId))) continue;
    const filename = getUploadedImageFilename(imageUrl, String(ownerId), baseUrl);
    if (!filename) return false;
    try {
      await access(resolve(propertyImagesDirectory, filename), constants.R_OK);
    } catch {
      return false;
    }
  }

  return true;
};

export const getOwnedUploadedImagePath = (imageUrl, ownerId, baseUrl) => {
  const filename = getUploadedImageFilename(imageUrl, String(ownerId), baseUrl);
  return filename ? resolve(propertyImagesDirectory, filename) : null;
};
