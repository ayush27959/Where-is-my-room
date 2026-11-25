const mathuraPostalCodes = new Map([
  ["281001", { district: "Mathura", locality: "Mathura Head Office" }],
  ["281004", { district: "Mathura", locality: "Mathura" }],
  ["281006", { district: "Mathura", locality: "Mathura Refinery" }],
  ["281121", { district: "Mathura", locality: "Vrindavan" }],
  ["281401", { district: "Mathura", locality: "Chhata" }],
  ["281502", { district: "Mathura", locality: "Govardhan" }],
]);

const fetchPostalData = async (url, provider) => {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) return { reachable: true, data: null };
    return { reachable: true, data: await response.json() };
  } catch (error) {
    console.warn(`${provider} PIN lookup unavailable:`, error.message);
    return { reachable: false, data: null };
  }
};

const lookupWithZippo = async (pincode) => {
  const response = await fetchPostalData(
    `https://api.zippopotam.us/in/${pincode}`,
    "Zippopotam",
  );
  const result = response.data;
  if (
    result?.country !== "India" ||
    !Array.isArray(result.places) ||
    !result.places.length
  ) {
    return { data: null, reachable: response.reachable };
  }

  const mathuraPlace = mathuraPostalCodes.get(pincode);
  const postOffices = result.places.map((place) => ({
    name: place["place name"],
    district: mathuraPlace?.district || place["place name"],
    state: place.state,
    pincode,
  }));
  return {
    data: {
      pincode,
      district: mathuraPlace?.district || result.places[0]["place name"],
      state: result.places[0].state,
      postOffices,
      source: "Zippopotam.us",
    },
    reachable: response.reachable,
  };
};

const lookupWithIndiaPost = async (pincode) => {
  const response = await fetchPostalData(
    `https://api.postalpincode.in/pincode/${pincode}`,
    "India Post",
  );
  const result = response.data;
  const [entry] = Array.isArray(result) ? result : [];
  if (entry?.Status !== "Success" || !Array.isArray(entry.PostOffice) || !entry.PostOffice.length) {
    return { data: null, reachable: response.reachable };
  }

  const mathuraPlace = mathuraPostalCodes.get(pincode);
  const postOffices = entry.PostOffice.map((office) => ({
    name: office.Name,
    district: mathuraPlace?.district || office.District,
    state: office.State,
    pincode: office.Pincode,
  }));
  return {
    data: {
      pincode,
      district: mathuraPlace?.district || entry.PostOffice[0].District,
      state: entry.PostOffice[0].State,
      postOffices,
      source: "India Post PIN-code service",
    },
    reachable: response.reachable,
  };
};

export const lookupPostalCode = async (req, res) => {
  const { pincode } = req.params;
  if (!/^\d{6}$/.test(pincode)) {
    return res.status(400).json({ message: "Enter a valid 6-digit Indian PIN code" });
  }

  try {
    const zippoResult = await lookupWithZippo(pincode);
    if (zippoResult?.data) return res.json(zippoResult.data);

    const indiaPostResult = await lookupWithIndiaPost(pincode);
    if (indiaPostResult.data) return res.json(indiaPostResult.data);

    const mathuraPlace = mathuraPostalCodes.get(pincode);
    if (mathuraPlace) {
      return res.json({
        pincode,
        district: mathuraPlace.district,
        state: "Uttar Pradesh",
        postOffices: [{
          name: mathuraPlace.locality,
          district: mathuraPlace.district,
          state: "Uttar Pradesh",
          pincode,
        }],
        source: "offline Mathura sample directory",
      });
    }

    if (zippoResult?.reachable || indiaPostResult.reachable) {
      return res.status(404).json({ message: "No Indian post office was found for that PIN code" });
    }
    return res.status(502).json({ message: "Postal lookup services are temporarily unreachable" });
  } catch (error) {
    console.error("Postal code lookup failed:", error);
    return res.status(500).json({ message: "PIN-code lookup failed unexpectedly" });
  }
};

export const lookupPostalCodeByCoordinates = async (req, res) => {
  const latitude = Number(req.query.latitude);
  const longitude = Number(req.query.longitude);
  if (
    !Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
    !Number.isFinite(longitude) || longitude < -180 || longitude > 180
  ) {
    return res.status(400).json({ message: "Provide valid GPS coordinates" });
  }

  try {
    const url = new URL("https://nominatim.openstreetmap.org/reverse");
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("lat", String(latitude));
    url.searchParams.set("lon", String(longitude));
    url.searchParams.set("zoom", "18");
    url.searchParams.set("addressdetails", "1");

    const response = await fetch(url, {
      headers: { "User-Agent": "WhereIsMyRoom/1.0" },
      signal: AbortSignal.timeout(7000),
    });
    if (!response.ok) {
      return res.status(502).json({ message: "Could not look up the PIN code for this location" });
    }

    const result = await response.json();
    const pincode = result?.address?.postcode?.match(/\b\d{6}\b/)?.[0];
    if (result?.address?.country_code !== "in" || !pincode) {
      return res.status(404).json({ message: "No Indian PIN code was found for this location" });
    }

    return res.json({ pincode });
  } catch (error) {
    console.error("Reverse PIN-code lookup failed:", error);
    return res.status(502).json({ message: "PIN-code lookup is temporarily unavailable" });
  }
};
