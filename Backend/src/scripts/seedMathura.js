import dotenv from "dotenv";
import mongoose from "mongoose";
import UserModel from "../user/user.model.js";
import PropertyModel from "../property/property.model.js";

dotenv.config();

const demoListings = [
  {
    title: "DEMO · Private room near Krishna Nagar",
    propertyType: "Room",
    locality: "Krishna Nagar",
    postalCode: "281004",
    latitude: 27.4834,
    longitude: 77.6823,
    monthlyRent: 6500,
    securityDeposit: 6500,
    furnishing: "Furnished",
    bedrooms: 1,
    amenities: ["Wi-Fi", "Wardrobe", "Water"],
  },
  {
    title: "DEMO · Student PG near Mathura Junction",
    propertyType: "PG",
    locality: "Dampier Nagar",
    postalCode: "281001",
    latitude: 27.4898,
    longitude: 77.6735,
    monthlyRent: 5500,
    securityDeposit: 3000,
    furnishing: "Furnished",
    bedrooms: 1,
    amenities: ["Meals", "Wi-Fi", "Laundry"],
  },
  {
    title: "DEMO · Shared room in Vrindavan",
    propertyType: "PG",
    locality: "Raman Reti",
    postalCode: "281121",
    latitude: 27.5818,
    longitude: 77.6946,
    monthlyRent: 4500,
    securityDeposit: 2500,
    furnishing: "Furnished",
    bedrooms: 1,
    amenities: ["Meals", "Water", "Housekeeping"],
  },
  {
    title: "DEMO · Bright studio near Banke Bihari Temple",
    propertyType: "Flat",
    locality: "Gotam Nagar",
    postalCode: "281121",
    latitude: 27.5792,
    longitude: 77.7008,
    monthlyRent: 10500,
    securityDeposit: 10500,
    furnishing: "Semi-furnished",
    bedrooms: 1,
    amenities: ["Balcony", "Water", "Two-wheeler parking"],
  },
  {
    title: "DEMO · Affordable room on Govardhan Road",
    propertyType: "Room",
    locality: "Govardhan Road",
    postalCode: "281006",
    latitude: 27.4931,
    longitude: 77.6438,
    monthlyRent: 5000,
    securityDeposit: 5000,
    furnishing: "Semi-furnished",
    bedrooms: 1,
    amenities: ["Water", "Ceiling fan"],
  },
  {
    title: "DEMO · Family flat in Mathura city",
    propertyType: "Flat",
    locality: "Janma Bhumi",
    postalCode: "281001",
    latitude: 27.5041,
    longitude: 77.6722,
    monthlyRent: 14500,
    securityDeposit: 20000,
    furnishing: "Semi-furnished",
    bedrooms: 2,
    amenities: ["Kitchen", "Balcony", "Parking"],
  },
  {
    title: "DEMO · Quiet PG near Prem Mandir",
    propertyType: "PG",
    locality: "Chaitanya Vihar",
    postalCode: "281121",
    latitude: 27.5904,
    longitude: 77.6968,
    monthlyRent: 7000,
    securityDeposit: 3500,
    furnishing: "Furnished",
    bedrooms: 1,
    amenities: ["Wi-Fi", "Meals", "Power backup"],
  },
  {
    title: "DEMO · Open plot-side room in Govardhan",
    propertyType: "Room",
    locality: "Govardhan",
    postalCode: "281502",
    latitude: 27.4964,
    longitude: 77.4628,
    monthlyRent: 4000,
    securityDeposit: 2000,
    furnishing: "Unfurnished",
    bedrooms: 1,
    amenities: ["Water", "Two-wheeler parking"],
  },
];

const runSeed = async () => {
  if (process.env.SEED_MATHURA !== "true") {
    throw new Error("Set SEED_MATHURA=true to confirm you want to add demo records.");
  }
  if (!process.env.DB_URL || !process.env.DEMO_OWNER_PASSWORD) {
    throw new Error("Configure DB_URL and DEMO_OWNER_PASSWORD in Backend/.env first.");
  }
  const localDatabase = /^mongodb:\/\/(localhost|127\.0\.0\.1)(:\d+)?(?:\/|$)/i.test(process.env.DB_URL);
  if (!localDatabase && process.env.CONFIRM_REMOTE_SEED !== "true") {
    throw new Error("Remote databases require CONFIRM_REMOTE_SEED=true as an additional confirmation.");
  }
  if (process.env.DEMO_OWNER_PASSWORD.length < 8) {
    throw new Error("DEMO_OWNER_PASSWORD must contain at least 8 characters.");
  }

  await mongoose.connect(process.env.DB_URL, { dbName: "where-is-my-room" });
  const demoEmail = (process.env.DEMO_OWNER_EMAIL || "demo-owner@whereismyroom.local").toLowerCase();
  let owner = await UserModel.findOne({ email: demoEmail });
  if (!owner) {
    owner = await UserModel.create({
      fullname: "Mathura Demo Owner",
      mobile: "0000000000",
      email: demoEmail,
      password: process.env.DEMO_OWNER_PASSWORD,
      role: "owner",
      status: true,
    });
  } else if (owner.role !== "owner") {
    throw new Error("DEMO_OWNER_EMAIL already belongs to an account that is not an owner.");
  }

  for (const listing of demoListings) {
    await PropertyModel.updateOne(
      { title: listing.title, isDemo: true },
      {
        $set: {
          ...listing,
          description: "DEMO SAMPLE ONLY — not a real property or active rental offer. Replace this sample before contacting an owner or making rental decisions.",
          city: "Mathura",
          state: "Uttar Pradesh",
          address: listing.locality,
          ownerId: owner._id,
          location: {
            type: "Point",
            coordinates: [listing.longitude, listing.latitude],
          },
          status: "Available",
          isDemo: true,
        },
      },
      { upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
  }

  console.log(`Added or refreshed ${demoListings.length} clearly marked Mathura sample listings.`);
  console.log(`Demo owner account: ${demoEmail}`);
};

runSeed()
  .catch((error) => {
    console.error("Mathura demo seed failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
