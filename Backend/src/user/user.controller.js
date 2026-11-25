import UserModel from "./user.model.js";
import PropertyModel from "../property/property.model.js";
import mongoose from "mongoose";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { verifyGoogleIdToken, verifyPhoneIdToken } from "../utils/firebase-admin.js";
import { sendMail } from "../utils/mail.js";
import { forgotPasswordTemplate } from "../utils/forgot.template.js";
import { emailSignupOtpTemplate } from "../utils/email-signup-otp.template.js";
import EmailSignupOtpModel from "./email-signup-otp.model.js";

const createToken = async (user) => {
  return jwt.sign({
    id: user._id,
    fullname: user.fullname,
    email: user.email,
    mobile: user.mobile,
    role: user.role,
  }, process.env.AUTH_SECRETE, {
    expiresIn: "1d",
  });
};

const setAuthCookie = (res, token) => {
  res.cookie("authToken", token, {
    maxAge: 60 * 60 * 24 * 1000,
    httpOnly: true,
    secure: process.env.ENVIRONMENT === "DEV" ? false : true,
    sameSite: process.env.ENVIRONMENT === "DEV" ? "lax" : "none",
    path: "/",
    domain: undefined,
  });
};

const findLegacyPhoneAccount = (phoneNumber) => {
  const digits = phoneNumber.replace(/\D/g, "");
  const localIndianNumber = phoneNumber.startsWith("+91") && digits.length === 12
    ? digits.slice(2)
    : null;
  const legacyMobile = localIndianNumber
    ? { mobile: { $regex: `${localIndianNumber.split("").join("\\D*")}$` } }
    : { mobile: phoneNumber };
  return UserModel.findOne({ $or: [{ phoneNumber }, legacyMobile] }).select("_id");
};

const emailAlreadyRegistered = async (email) => {
  const escapedEmail = email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return Boolean(await UserModel.exists({
    email: { $regex: `^${escapedEmail}$`, $options: "i" },
  }));
};

const hashEmailOtp = (email, code) => createHmac("sha256", process.env.AUTH_SECRETE)
  .update(`${email}:${code}`)
  .digest("hex");

const completeLogin = async (user, res, statusCode = 200) => {
  const token = await createToken(user);
  setAuthCookie(res, token);
  return res.status(statusCode).json({
    message: "Login Success",
    role: user.role,
    user: {
      id: user._id,
      fullname: user.fullname,
      email: user.email,
      mobile: user.mobile,
      role: user.role,
    },
  });
};

export const signupWithPhone = async (req, res) => {
  try {
    const body = req.body || {};
    const { firebaseUid, phoneNumber } = await verifyPhoneIdToken(body.idToken);
    const fullname = typeof body.fullname === "string" ? body.fullname.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const role = body.role === "owner" ? "owner" : "tenant";
    if (!fullname) {
      return res.status(400).json({ message: "Your name is required" });
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: "Enter a valid email address" });
    }
    if (password && (!email || password.length < 8)) {
      return res.status(400).json({ message: "Email login requires an email and a password of at least 8 characters" });
    }
    if (email && await emailAlreadyRegistered(email)) {
      return res.status(409).json({
        code: "EMAIL_IN_USE",
        message: "This email is already linked to an account. Sign in or use another email.",
      });
    }

    const uidAccount = await UserModel.findOne({ firebaseUid }).select("_id");
    if (uidAccount) {
      return res.status(409).json({ message: "This phone already has an account. Sign in instead." });
    }
    const existingAccount = await findLegacyPhoneAccount(phoneNumber);
    if (existingAccount) {
      return res.status(409).json({
        code: "PHONE_MIGRATION_REQUIRED",
        message: "This phone number is linked to an existing account. Contact support to migrate it before signing in.",
      });
    }

    const user = await UserModel.create({
      fullname,
      mobile: phoneNumber,
      phoneNumber,
      firebaseUid,
      phoneVerified: true,
      ...(email ? { email } : {}),
      emailVerified: false,
      ...(password ? { password } : {}),
      role,
      status: true,
    });
    return completeLogin(user, res, 201);
  } catch (error) {
    if (error.status) {
      if (error.status >= 500) console.error("Firebase phone signup failed:", error.cause || error);
      return res.status(error.status).json({
        code: error.code,
        message: error.code === "FIREBASE_ADMIN_NOT_CONFIGURED"
          ? "Phone sign-in is not configured on the backend. Set the Firebase Admin credentials in Backend/.env."
          : error.status >= 500 ? "Phone authentication is temporarily unavailable" : error.message,
      });
    }
    if (error.code === 11000 && (error.keyPattern?.email || error.keyValue?.email)) {
      return res.status(409).json({
        code: "EMAIL_IN_USE",
        message: "This email is already linked to an account. Sign in or use another email.",
      });
    }
    if (error.code === 11000) {
      return res.status(409).json({ message: "An account already uses this phone number or email" });
    }
    if (error.name === "ValidationError") {
      return res.status(400).json({ message: error.message });
    }
    console.error("Phone signup failed:", error);
    return res.status(500).json({ message: "Unable to create account" });
  }
};

export const continueWithGoogle = async (req, res) => {
  try {
    const { firebaseUid, email, fullname } = await verifyGoogleIdToken(req.body?.idToken);
    const existingFirebaseAccount = await UserModel.findOne({ firebaseUid });
    if (existingFirebaseAccount) {
      if (!existingFirebaseAccount.status) {
        return res.status(403).json({ message: "This account is not active" });
      }
      return completeLogin(existingFirebaseAccount, res);
    }

    if (await emailAlreadyRegistered(email)) {
      return res.status(409).json({
        code: "EMAIL_IN_USE",
        message: "An account already uses this email. Sign in with its original method.",
      });
    }

    const user = await UserModel.create({
      fullname: fullname || email.split("@")[0],
      mobile: "",
      email,
      emailVerified: true,
      firebaseUid,
      role: "tenant",
      status: true,
    });
    return completeLogin(user, res, 201);
  } catch (error) {
    if (error.status) {
      if (error.status >= 500) console.error("Google authentication failed:", error.cause || error);
      return res.status(error.status).json({
        code: error.code,
        message: error.code === "FIREBASE_ADMIN_NOT_CONFIGURED"
          ? "Google sign-in is not configured on the backend. Set the Firebase Admin credentials in Backend/.env."
          : error.status >= 500 ? "Google authentication is temporarily unavailable" : error.message,
      });
    }
    if (error.code === 11000) {
      return res.status(409).json({
        code: "EMAIL_IN_USE",
        message: "An account already uses this email. Sign in with its original method.",
      });
    }
    if (error.name === "ValidationError") {
      return res.status(400).json({ message: error.message });
    }
    console.error("Google authentication failed:", error);
    return res.status(500).json({ message: "Unable to complete Google sign-in" });
  }
};

export const loginWithPhone = async (req, res) => {
  try {
    const { firebaseUid, phoneNumber } = await verifyPhoneIdToken(req.body?.idToken);
    const user = await UserModel.findOne({ firebaseUid });
    if (!user) {
      return res.status(404).json({
        message: "No account is registered with this phone. Create an account first, or contact support to migrate an existing account.",
      });
    }
    if (!user.status) return res.status(403).json({ message: "This account is not active" });
    if (user.phoneNumber !== phoneNumber) {
      return res.status(403).json({ message: "This phone number no longer matches the account. Contact support." });
    }
    return completeLogin(user, res);
  } catch (error) {
    if (error.status) {
      if (error.status >= 500) console.error("Firebase phone login failed:", error.cause || error);
      return res.status(error.status).json({
        code: error.code,
        message: error.code === "FIREBASE_ADMIN_NOT_CONFIGURED"
          ? "Phone sign-in is not configured on the backend. Set the Firebase Admin credentials in Backend/.env."
          : error.status >= 500 ? "Phone authentication is temporarily unavailable" : error.message,
      });
    }
    console.error("Phone login failed:", error);
    return res.status(500).json({ message: "Unable to sign in" });
  }
};

export const loginWithEmail = async (req, res) => {
  try {
    const body = req.body || {};
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const user = await UserModel.findOne({ email });
    if (!user || !user.password || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }
    if (!user.status) return res.status(403).json({ message: "This account is not active" });
    return completeLogin(user, res);
  } catch (error) {
    console.error("Email login failed:", error);
    return res.status(500).json({ message: "Unable to sign in" });
  }
};

export const requestEmailSignupOtp = async (req, res) => {
  try {
    const body = req.body || {};
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: "Enter a valid email address" });
    }
    if (!process.env.AUTH_SECRETE) {
      return res.status(503).json({ message: "Email verification is not configured on the backend" });
    }
    if (await emailAlreadyRegistered(email)) {
      return res.status(409).json({ message: "An account already uses this email. Sign in instead." });
    }

    const existingChallenge = await EmailSignupOtpModel.findOne({ email });
    if (existingChallenge && Date.now() - existingChallenge.updatedAt.getTime() < 60_000) {
      return res.status(429).json({ message: "Wait one minute before requesting another email code." });
    }

    const code = String(randomInt(100000, 1000000));
    try {
      await sendMail(
        email,
        "Your Where Is My Room verification code",
        emailSignupOtpTemplate(code),
      );
    } catch (error) {
      console.error("Email signup OTP could not be sent:", error);
      return res.status(503).json({ message: "Unable to send an email code. Check the email sender configuration." });
    }

    await EmailSignupOtpModel.findOneAndUpdate(
      { email },
      {
        $set: {
          codeHash: hashEmailOtp(email, code),
          attempts: 0,
          expiresAt: new Date(Date.now() + 5 * 60 * 1000),
        },
        $setOnInsert: { email },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    return res.json({ message: "A verification code has been sent to your email." });
  } catch (error) {
    console.error("Email signup OTP request failed:", error);
    return res.status(500).json({ message: "Unable to request an email verification code" });
  }
};

export const signupWithVerifiedEmail = async (req, res) => {
  try {
    const body = req.body || {};
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const code = typeof body.code === "string" ? body.code.trim() : "";
    const fullname = typeof body.fullname === "string" ? body.fullname.trim() : "";
    const mobile = typeof body.mobile === "string" ? body.mobile.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const role = body.role === "owner" ? "owner" : "tenant";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^\d{6}$/.test(code)) {
      return res.status(400).json({ message: "Enter a valid email and 6-digit verification code" });
    }
    if (!fullname || !mobile || password.length < 8) {
      return res.status(400).json({ message: "Name, phone number, and an 8-character password are required" });
    }
    if (!process.env.AUTH_SECRETE) {
      return res.status(503).json({ message: "Email verification is not configured on the backend" });
    }

    const challenge = await EmailSignupOtpModel.findOne({ email })
      .select("+codeHash");
    if (!challenge || challenge.expiresAt <= new Date()) {
      return res.status(400).json({ message: "This email code is invalid or expired. Request a new code." });
    }
    if (challenge.attempts >= 5) {
      await EmailSignupOtpModel.deleteOne({ _id: challenge._id });
      return res.status(429).json({ message: "Too many incorrect codes. Request a new email code." });
    }

    const expectedHash = Buffer.from(hashEmailOtp(email, code), "hex");
    const storedHash = Buffer.from(challenge.codeHash, "hex");
    if (expectedHash.length !== storedHash.length || !timingSafeEqual(expectedHash, storedHash)) {
      challenge.attempts += 1;
      if (challenge.attempts >= 5) await EmailSignupOtpModel.deleteOne({ _id: challenge._id });
      else await challenge.save();
      return res.status(400).json({ message: "The email verification code is incorrect." });
    }

    if (await emailAlreadyRegistered(email)) {
      await EmailSignupOtpModel.deleteOne({ _id: challenge._id });
      return res.status(409).json({ message: "An account already uses this email. Sign in instead." });
    }

    await EmailSignupOtpModel.deleteOne({ _id: challenge._id });
    const user = await UserModel.create({
      fullname,
      mobile,
      email,
      emailVerified: true,
      phoneVerified: false,
      password,
      role,
      status: true,
    });
    return completeLogin(user, res, 201);
  } catch (error) {
    if (error.code === 11000 && (error.keyPattern?.email || error.keyValue?.email)) {
      return res.status(409).json({
        code: "EMAIL_IN_USE",
        message: "An account already uses this email. Sign in instead.",
      });
    }
    if (error.code === 11000) {
      return res.status(409).json({ message: "An account already uses this phone number" });
    }
    if (error.name === "ValidationError") {
      return res.status(400).json({ message: error.message });
    }
    console.error("Email-verified signup failed:", error);
    return res.status(500).json({ message: "Unable to create account" });
  }
};

export const forgotPassword = async (req, res) => {
  try {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    if (!email) return res.status(400).json({ message: "Enter the email address for your account" });
    const user = await UserModel.findOne({ email });
    if (!user || !user.password) {
      return res.json({ message: "If an email-login account uses that address, password reset instructions have been sent." });
    }
    if (!process.env.DOMAIN) {
      console.error("Password reset email cannot be generated: DOMAIN is not configured");
      return res.status(503).json({ message: "Password reset is not configured. Please contact support." });
    }
    if (!process.env.FORGOT_TOKEN_SECRET) {
      console.error("Password reset email cannot be generated: FORGOT_TOKEN_SECRET is not configured");
      return res.status(503).json({ message: "Password reset is not configured. Please contact support." });
    }

    const resetToken = jwt.sign({ id: user._id }, process.env.FORGOT_TOKEN_SECRET, { expiresIn: "15m" });
    const resetLink = new URL("/forgot-password", process.env.DOMAIN);
    resetLink.searchParams.set("token", resetToken);
    await sendMail(
      email,
      "Reset your Where Is My Room password",
      forgotPasswordTemplate(user.fullname, resetLink.toString()),
    );
    return res.json({
      message: "If an email-login account uses that address, password reset instructions have been sent.",
    });
  } catch (error) {
    console.error("Password reset email failed:", error);
    return res.status(502).json({ message: "Reset email could not be sent. Please try again later." });
  }
};

export const verifyPasswordResetToken = async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ message: "No token provided" });
    const [type, token] = authHeader.split(" ");
    if (type !== "Bearer" || !token) return res.status(401).json({ message: "Invalid token format" });
    const payload = jwt.verify(token, process.env.FORGOT_TOKEN_SECRET);
    return res.json({ message: "Verified successfully", user: payload });
  } catch {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
};

export const changePassword = async (req, res) => {
  try {
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    if (password.length < 8) {
      return res.status(400).json({ message: "Use a password with at least 8 characters" });
    }
    const user = await UserModel.findById(req.user.id);
    if (!user || !user.status) return res.status(404).json({ message: "Account not found" });
    user.password = password;
    await user.save();
    return res.json({ message: "Password changed successfully" });
  } catch (error) {
    console.error("Password change failed:", error);
    return res.status(500).json({ message: "Unable to change password" });
  }
};



// 4. Logout User

export const logout = async (req, res) => {

  try {

    res.cookie("authToken", null, {

      httpOnly: true,

      secure: process.env.ENVIRONMENT !== "DEV",

      sameSite: process.env.ENVIRONMENT === "DEV" ? "lax" : "none",

      path: "/",

      domain: undefined,

      maxAge: 0,

    });

    res.status(200).json({ message: "Logout Success" });

  } catch (error) {

    res.status(401).json({ message: error.message });

  }

};



export const getAllUsers = async (req, res) => {

  try {

    const users = await UserModel.find().select("-password").sort({ createdAt: -1 });

    res.json(users);

  } catch (error) {

    console.log("getAllUsers ERROR:", error);

    return res.status(500).json({ message: error.message });

  }

};

export const getFavorites = async (req, res) => {
  try {
    const user = await UserModel.findById(req.user.id).select("favorites");
    if (!user) return res.status(404).json({ message: "User not found" });

    const properties = await PropertyModel.find({
      _id: { $in: user.favorites },
      status: "Available",
    }).select("-location").populate("ownerId", "fullname").lean();
    return res.json(properties);
  } catch (error) {
    console.error("Saved properties lookup failed:", error);
    return res.status(500).json({ message: "Unable to load saved properties" });
  }
};

export const toggleFavorite = async (req, res) => {
  try {
    const { propertyId } = req.params;
    if (!mongoose.isValidObjectId(propertyId)) {
      return res.status(400).json({ message: "Invalid property id" });
    }

    const propertyExists = await PropertyModel.exists({ _id: propertyId, status: "Available" });
    if (!propertyExists) return res.status(404).json({ message: "Property not found" });

    const user = await UserModel.findById(req.user.id).select("favorites");
    if (!user) return res.status(404).json({ message: "User not found" });

    const alreadySaved = user.favorites.some((id) => String(id) === propertyId);
    if (alreadySaved) {
      user.favorites.pull(propertyId);
    } else {
      user.favorites.addToSet(propertyId);
    }
    await user.save();
    return res.json({ isFavorite: !alreadySaved });
  } catch (error) {
    console.error("Saved property update failed:", error);
    return res.status(500).json({ message: "Unable to update saved properties" });
  }
};

export const getProfile = async (req, res) => {
  try {
    const user = await UserModel.findById(req.user.id)
      .select("fullname mobile phoneVerified email emailVerified role status preferences ownerVerificationStatus ownerIdentityDocumentType ownerIdentityDocumentStatus ownerIdentityDocumentUploadedAt profilePhotoFilename")
      .lean();
    if (!user || !user.status) {
      return res.status(401).json({ message: "Account is unavailable" });
    }
    const { profilePhotoFilename, ...profile } = user;
    return res.json({ ...profile, profilePhotoAvailable: Boolean(profilePhotoFilename), id: user._id });
  } catch (error) {
    console.error("Profile lookup failed:", error);
    return res.status(500).json({ message: "Unable to load profile" });
  }
};

export const requestOwnerVerification = async (req, res) => {
  try {
    const user = await UserModel.findById(req.user.id);
    if (!user || !user.status) {
      return res.status(401).json({ message: "Account is unavailable" });
    }
    if (user.role !== "owner") {
      return res.status(403).json({ message: "Only room owners can request owner verification" });
    }
    if (user.ownerVerificationStatus === "approved") {
      return res.status(400).json({ message: "Your owner profile is already approved" });
    }
    if (user.ownerVerificationStatus === "pending") {
      return res.status(400).json({ message: "Your verification request is already under review" });
    }

    user.ownerVerificationStatus = "pending";
    user.ownerVerificationReviewedAt = null;
    user.ownerVerificationReviewedBy = null;
    await user.save();

    return res.json({
      ownerVerificationStatus: user.ownerVerificationStatus,
      message: "Your request is pending admin review. Submit a government ID separately from the account completion section if requested.",
    });
  } catch (error) {
    console.error("Owner verification request failed:", error);
    return res.status(500).json({ message: "Unable to submit owner verification request" });
  }
};

export const updateProfile = async (req, res) => {
  try {
    const updates = {};
    if (typeof req.body.fullname === "string") updates.fullname = req.body.fullname.trim();
    if (typeof req.body.mobile === "string" && req.body.mobile.trim() !== req.user.mobile) {
      return res.status(400).json({ message: "Changing your phone number requires phone verification" });
    }
    if (req.body.preferences && typeof req.body.preferences === "object") {
      if (typeof req.body.preferences.city === "string") {
        updates["preferences.city"] = req.body.preferences.city.trim();
      }
      const { maxRent } = req.body.preferences;
      if (maxRent === null || (typeof maxRent === "number" && Number.isFinite(maxRent) && maxRent >= 0)) {
        updates["preferences.maxRent"] = maxRent;
      }
    }

    if (!Object.keys(updates).length) {
      return res.status(400).json({ message: "Provide profile information to update" });
    }

    const user = await UserModel.findByIdAndUpdate(req.user.id, updates, {
      new: true,
      runValidators: true,
    }).select("fullname mobile email role status preferences ownerVerificationStatus");
    if (!user || !user.status) {
      return res.status(401).json({ message: "Account is unavailable" });
    }
    return res.json({ ...user.toObject(), id: user._id });
  } catch (error) {
    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({ message: error.message });
    }
    console.error("Profile update failed:", error);
    return res.status(500).json({ message: "Unable to update profile" });
  }
};



// 9. Update User Status

export const updateStatus = async (req, res) => {

  try {

    const { status } = req.body;
    const { id } = req.params;
    if (typeof status !== "boolean") {
      return res.status(400).json({ message: "Status must be true or false" });
    }
    if (String(req.user.id) === id) {
      return res.status(400).json({ message: "You cannot change your own account status" });
    }

    const user = await UserModel.findById(id);
    if (!user) return res.status(404).json({ message: "User not found" });
    if (user.role === "admin" && !status) {
      const activeAdmins = await UserModel.countDocuments({ role: "admin", status: true });
      if (activeAdmins <= 1) {
        return res.status(400).json({ message: "The last active administrator cannot be disabled" });
      }
    }
    user.status = status;
    await user.save();
    const safeUser = user.toObject();
    delete safeUser.password;
    return res.json(safeUser);

  } catch (error) {

    console.error("User status update failed:", error);
    return res.status(500).json({ message: "Unable to update account status" });

  }

}

export const updateUserRole = async (req, res) => {
  try {
    const { role } = req.body;
    if (!["user", "tenant", "owner", "admin"].includes(role)) {
      return res.status(400).json({ message: "Select a valid account role" });
    }
    if (String(req.user.id) === req.params.id) {
      return res.status(400).json({ message: "You cannot change your own account role" });
    }

    const user = await UserModel.findById(req.params.id);
    if (!user) return res.status(404).json({ message: "User not found" });
    if (user.role === "admin" && role !== "admin" && user.status) {
      const activeAdmins = await UserModel.countDocuments({ role: "admin", status: true });
      if (activeAdmins <= 1) {
        return res.status(400).json({ message: "The last active administrator cannot be demoted" });
      }
    }
    if (user.role === "owner" && role !== "owner") {
      user.ownerIdentityDocumentType = null;
      user.ownerIdentityDocumentStatus = "not_submitted";
      user.ownerIdentityDocumentEncrypted = null;
      user.ownerIdentityDocumentMimeType = null;
      user.ownerIdentityDocumentUploadedAt = null;
      user.ownerIdentityDocumentReviewedAt = null;
      user.ownerIdentityDocumentReviewedBy = null;
    }
    user.role = role;
    await user.save();
    const safeUser = user.toObject();
    delete safeUser.password;
    return res.json(safeUser);
  } catch (error) {
    console.error("User role update failed:", error);
    return res.status(500).json({ message: "Unable to update account role" });
  }
};