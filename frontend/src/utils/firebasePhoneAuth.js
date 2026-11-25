import { getApp, getApps, initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  RecaptchaVerifier,
  signInWithPopup,
  signInWithPhoneNumber,
  signOut,
} from "firebase/auth";

const getFirebaseAuth = () => {
  const config = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
  };
  if (Object.values(config).some((value) => !value)) {
    throw new Error("Firebase is not configured. Add the VITE_FIREBASE_* settings to frontend/.env.");
  }
  const app = getApps().length ? getApp() : initializeApp(config);
  return getAuth(app);
};

const verifierHosts = new WeakMap();

export const normalizePhoneNumber = (value) => {
  const phone = value.trim().replace(/[\s().-]/g, "");
  if (/^\d{10}$/.test(phone)) return `+91${phone}`;
  if (/^91\d{10}$/.test(phone)) return `+${phone}`;
  return phone;
};

export const isValidPhoneNumber = (value) => /^\+[1-9]\d{7,14}$/.test(normalizePhoneNumber(value));

export const requestPhoneOtp = async (phoneNumber, container, verifierRef) => {
  if (!container) {
    throw new Error("The phone verification container is unavailable. Refresh the page and try again.");
  }

  const auth = getFirebaseAuth();
  clearPhoneVerifier(verifierRef);
  const verifierHost = container.ownerDocument.createElement("div");
  container.replaceChildren(verifierHost);

  try {
    const verifier = new RecaptchaVerifier(auth, verifierHost, { size: "invisible" });
    verifierRef.current = verifier;
    verifierHosts.set(verifierRef, verifierHost);
    await verifier.render();
    return await signInWithPhoneNumber(auth, phoneNumber, verifier);
  } catch (error) {
    clearPhoneVerifier(verifierRef);
    verifierHost.remove();
    throw error;
  }
};

export const signInWithGoogle = async () => {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return signInWithPopup(getFirebaseAuth(), provider);
};

export const clearPhoneVerifier = (verifierRef) => {
  const verifierHost = verifierHosts.get(verifierRef);
  verifierRef.current?.clear();
  verifierRef.current = null;
  verifierHosts.delete(verifierRef);
  verifierHost?.remove();
};

export const clearFirebasePhoneSession = async () => {
  if (!getApps().length) return;
  try {
    await signOut(getAuth(getApp()));
  } catch (error) {
    console.error("Firebase phone session cleanup failed:", error);
  }
};
