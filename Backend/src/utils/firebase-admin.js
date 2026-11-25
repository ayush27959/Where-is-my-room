import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const getAdminAuth = () => {
  const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY } = process.env;
  if (!FIREBASE_PROJECT_ID || !FIREBASE_CLIENT_EMAIL || !FIREBASE_PRIVATE_KEY) {
    const error = new Error("Firebase Admin credentials are not configured");
    error.status = 503;
    error.code = "FIREBASE_ADMIN_NOT_CONFIGURED";
    throw error;
  }

  const app = getApps()[0] || initializeApp({
    credential: cert({
      projectId: FIREBASE_PROJECT_ID,
      clientEmail: FIREBASE_CLIENT_EMAIL,
      privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
    }),
  });
  return getAuth(app);
};

export const verifyPhoneIdToken = async (idToken) => {
  if (typeof idToken !== "string" || !idToken.trim()) {
    const error = new Error("A Firebase phone sign-in token is required");
    error.status = 400;
    throw error;
  }

  let decoded;
  try {
    decoded = await getAdminAuth().verifyIdToken(idToken);
  } catch (cause) {
    const error = new Error("Unable to verify the phone sign-in token");
    error.status = cause.status || (cause.code?.startsWith("auth/") ? 401 : 503);
    error.code = cause.code;
    error.cause = cause;
    throw error;
  }

  if (!decoded.phone_number || decoded.firebase?.sign_in_provider !== "phone") {
    const error = new Error("A verified Firebase phone sign-in is required");
    error.status = 401;
    throw error;
  }

  return {
    firebaseUid: decoded.uid,
    phoneNumber: decoded.phone_number,
  };
};

export const verifyGoogleIdToken = async (idToken) => {
  if (typeof idToken !== "string" || !idToken.trim()) {
    const error = new Error("A Google sign-in token is required");
    error.status = 400;
    throw error;
  }

  let decoded;
  try {
    decoded = await getAdminAuth().verifyIdToken(idToken);
  } catch (cause) {
    const error = new Error("Unable to verify the Google sign-in token");
    error.status = cause.status || (cause.code?.startsWith("auth/") ? 401 : 503);
    error.code = cause.code;
    error.cause = cause;
    throw error;
  }

  if (
    decoded.firebase?.sign_in_provider !== "google.com" ||
    !decoded.email ||
    decoded.email_verified !== true
  ) {
    const error = new Error("A verified Google sign-in is required");
    error.status = 401;
    throw error;
  }

  return {
    firebaseUid: decoded.uid,
    email: decoded.email.trim().toLowerCase(),
    fullname: typeof decoded.name === "string" ? decoded.name.trim() : "",
  };
};
