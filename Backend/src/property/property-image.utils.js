import { access } from "node:fs/promises";
import { constants } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const propertyImagesDirectory = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../uploads",
);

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

const getUploadedImageFilename = (imageUrl, ownerId, baseUrl) => {
  if (typeof imageUrl !== "string") return null;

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

export const validateUploadedPropertyImages = async (images, ownerId, baseUrl) => {
  if (!Array.isArray(images) || images.length > 5) return false;

  for (const imageUrl of images) {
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
