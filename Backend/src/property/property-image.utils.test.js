import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import {
  getOwnedCloudinaryImagePublicId,
  uploadPropertyImageToCloudinary,
  validateUploadedPropertyImages,
} from "./property-image.utils.js";

const ownerId = "0123456789abcdef01234567";
const publicId = `property-rooms/${ownerId}-12345678-1234-1234-1234-123456789abc`;
const imageUrl = `https://res.cloudinary.com/test-cloud/image/upload/v1234567890/${publicId}.jpg`;

test("Cloudinary URLs are validated for the configured cloud and owning account", async (t) => {
  const previousCloudName = process.env.CLOUDINARY_CLOUD_NAME;
  process.env.CLOUDINARY_CLOUD_NAME = "test-cloud";
  t.after(() => {
    if (previousCloudName === undefined) delete process.env.CLOUDINARY_CLOUD_NAME;
    else process.env.CLOUDINARY_CLOUD_NAME = previousCloudName;
  });

  assert.equal(getOwnedCloudinaryImagePublicId(imageUrl, ownerId), publicId);
  assert.equal(getOwnedCloudinaryImagePublicId(imageUrl, "1123456789abcdef01234567"), null);
  assert.equal(getOwnedCloudinaryImagePublicId(imageUrl.replace("res.cloudinary.com", "example.com"), ownerId), null);
  assert.equal(await validateUploadedPropertyImages([imageUrl], ownerId, null), true);
  assert.equal(await validateUploadedPropertyImages([`${imageUrl}?download=1`], ownerId, null), false);
});

test("Cloudinary uploads send a correctly signed request and return its secure URL", async (t) => {
  const previousValues = {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
  };
  process.env.CLOUDINARY_CLOUD_NAME = "test-cloud";
  process.env.CLOUDINARY_API_KEY = "test-key";
  process.env.CLOUDINARY_API_SECRET = "test-secret";
  const originalFetch = globalThis.fetch;
  let requestUrl;
  let requestForm;
  globalThis.fetch = async (url, options) => {
    requestUrl = url;
    requestForm = options.body;
    return new Response(JSON.stringify({ secure_url: imageUrl }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };

  t.after(() => {
    globalThis.fetch = originalFetch;
    if (previousValues.cloudName === undefined) delete process.env.CLOUDINARY_CLOUD_NAME;
    else process.env.CLOUDINARY_CLOUD_NAME = previousValues.cloudName;
    if (previousValues.apiKey === undefined) delete process.env.CLOUDINARY_API_KEY;
    else process.env.CLOUDINARY_API_KEY = previousValues.apiKey;
    if (previousValues.apiSecret === undefined) delete process.env.CLOUDINARY_API_SECRET;
    else process.env.CLOUDINARY_API_SECRET = previousValues.apiSecret;
  });

  const result = await uploadPropertyImageToCloudinary({
    buffer: Buffer.from("test image"),
    mimeType: "image/jpeg",
    ownerId,
    publicId,
  });
  const timestamp = requestForm.get("timestamp");
  const expectedSignature = createHash("sha1")
    .update(`public_id=${publicId}&timestamp=${timestamp}test-secret`)
    .digest("hex");

  assert.equal(requestUrl, "https://api.cloudinary.com/v1_1/test-cloud/image/upload");
  assert.equal(requestForm.get("api_key"), "test-key");
  assert.equal(requestForm.get("public_id"), publicId);
  assert.equal(requestForm.get("signature"), expectedSignature);
  assert.equal(result, imageUrl);
});
