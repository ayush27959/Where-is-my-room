import assert from "node:assert/strict";
import test from "node:test";
import { lookupPostalCodeByCoordinates } from "./location.controller.js";

const createResponse = () => ({
  statusCode: 200,
  body: null,
  status(statusCode) {
    this.statusCode = statusCode;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

test("reverse PIN lookup returns the Indian PIN code for valid coordinates", async (t) => {
  const originalFetch = globalThis.fetch;
  let requestUrl;
  globalThis.fetch = async (url) => {
    requestUrl = new URL(url);
    return new Response(JSON.stringify({
      address: { country_code: "in", postcode: "281001" },
    }), { status: 200 });
  };
  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  const response = createResponse();
  await lookupPostalCodeByCoordinates({
    query: { latitude: "27.4924", longitude: "77.6737" },
  }, response);

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body, { pincode: "281001" });
  assert.equal(requestUrl.hostname, "nominatim.openstreetmap.org");
  assert.equal(requestUrl.searchParams.get("lat"), "27.4924");
  assert.equal(requestUrl.searchParams.get("lon"), "77.6737");
});

test("reverse PIN lookup rejects invalid coordinates without making a request", async () => {
  const response = createResponse();
  await lookupPostalCodeByCoordinates({
    query: { latitude: "91", longitude: "77" },
  }, response);

  assert.equal(response.statusCode, 400);
  assert.match(response.body.message, /valid GPS coordinates/);
});

test("reverse PIN lookup reports when a location has no Indian PIN code", async (t) => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    address: { country_code: "in", postcode: "near Mathura" },
  }), { status: 200 });
  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  const response = createResponse();
  await lookupPostalCodeByCoordinates({
    query: { latitude: "27.4924", longitude: "77.6737" },
  }, response);

  assert.equal(response.statusCode, 404);
  assert.match(response.body.message, /No Indian PIN code/);
});
