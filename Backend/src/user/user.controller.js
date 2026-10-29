import UserModel from "./user.model.js";
import PropertyModel from "../property/property.model.js";
import mongoose from "mongoose";

import bcrypt from "bcrypt";

import jwt from "jsonwebtoken";
import { createHash, randomBytes } from "node:crypto";

import { sendMail } from "../utils/mail.js";


import { forgotPasswordTemplate } from "../utils/forgot.templete.js";
import { emailVerificationTemplate } from "../utils/email-verification.template.js";

const emailVerificationLifetimeMs = 24 * 60 * 60 * 1000;

const createEmailVerification = async (user) => {
  if (!process.env.DOMAIN) {
    throw new Error("DOMAIN is required to create email verification links");
  }
  const frontendUrl = new URL(process.env.DOMAIN);
  if (!["http:", "https:"].includes(frontendUrl.protocol)) {
    throw new Error("DOMAIN must use HTTP or HTTPS");
  }
  const rawToken = randomBytes(32).toString("hex");
  user.emailVerificationTokenHash = createHash("sha256").update(rawToken).digest("hex");
  user.emailVerificationExpiresAt = new Date(Date.now() + emailVerificationLifetimeMs);
  await user.save();

  const link = new URL("/verify-email", frontendUrl);
  link.searchParams.set("token", rawToken);
  await sendMail(
    user.email,
    "Verify your Where Is My Room email",
    emailVerificationTemplate(user.fullname, link.toString()),
  );
};

// 1. Create User

export const createUser = async (req, res) => {

  try {

    const { fullname, mobile, email, password, role } = req.body;
    if (!fullname || !mobile || !email || !password) {
      return res.status(400).json({ message: "Name, mobile, email, and password are required" });
    }

    const user = await UserModel.create({
      fullname,
      mobile,
      email: email.toLowerCase().trim(),
      password,
      role: role === "owner" ? "owner" : "tenant",
      status: true,
      emailVerified: false,
    });

    try {
      await createEmailVerification(user);
    } catch (mailError) {
      console.error("Signup verification email could not be sent:", mailError.message);
      return res.status(502).json({
        code: "VERIFICATION_EMAIL_FAILED",
        email: user.email,
        message: "Your account was created, but the verification email could not be sent. Check the email settings and request a new link.",
      });
    }

    return res.status(201).json({
      message: "Account created. Check your email to verify your address before signing in.",
      email: user.email,
    });

  } catch (error) {

    if (error.code === 11000) {
      return res.status(409).json({ message: "An account with this email already exists" });
    }
    if (error.name === "ValidationError") {
      return res.status(400).json({ message: error.message });
    }
    console.error("User creation failed:", error);
    return res.status(500).json({ message: "Unable to create account" });

  }

};



// Helper: Generate Token

const createToken = async (user) => {

  const payload = {

    id: user._id,

    fullname: user.fullname,

    email: user.email,

    role: user.role,

  };



  const token = await jwt.sign(payload, process.env.AUTH_SECRETE, {

    expiresIn: "1d",

  });



  return token;

};



// 3. Login User

export const loginUser = async (req, res) => {

  try {

    const { email, password } = req.body;



    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }
    const user = await UserModel.findOne({ email: email.toLowerCase().trim() });



    if (!user) return res.status(404).json({ message: "user not found" });

    if (!user.status) return res.status(404).json({ message: "You are not active member" });



    const isLoged = await bcrypt.compare(password, user.password);



    if (!isLoged)

      return res.status(401).json({ message: "incorrect password" });

    if (user.emailVerified === false) {
      return res.status(403).json({
        code: "EMAIL_NOT_VERIFIED",
        message: "Verify your email address before signing in. You can request a new verification link.",
      });
    }


    const token = await createToken(user);



    res.cookie("authToken", token, {

      maxAge: 60 * 60 * 24 * 1000,

      httpOnly: true,

      secure: process.env.ENVIRONMENT === "DEV" ? false : true,

      sameSite: process.env.ENVIRONMENT === "DEV" ? "lax" : "none",

      path: "/",

      domain: undefined,

    });



    res.json({
      message: "Login Success",
      role: user.role,
      user: {
        id: user._id,
        fullname: user.fullname,
        email: user.email,
        role: user.role,
      },
    });

  } catch (error) {

    res.status(500).json({ message: error.message });

  }

};

export const resendEmailVerification = async (req, res) => {
  try {
    const email = typeof req.body.email === "string" ? req.body.email.toLowerCase().trim() : "";
    if (!email) return res.status(400).json({ message: "Enter the email address used to register" });

    const user = await UserModel.findOne({ email, emailVerified: false });
    if (!user) {
      return res.json({ message: "If an unverified account uses that email, a new verification link has been sent." });
    }

    try {
      await createEmailVerification(user);
    } catch (mailError) {
      console.error("Email verification resend failed:", mailError.message);
      return res.status(502).json({ message: "The verification email could not be sent. Please try again later." });
    }
    return res.json({ message: "A new verification link has been sent. Check your inbox and spam folder." });
  } catch (error) {
    console.error("Email verification resend failed:", error);
    return res.status(500).json({ message: "Unable to resend the verification email" });
  }
};

export const verifyEmailAddress = async (req, res) => {
  try {
    const { token } = req.body;
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/i.test(token)) {
      return res.status(400).json({ message: "This verification link is invalid or expired. Request a new link." });
    }
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const user = await UserModel.findOne({
      emailVerified: false,
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpiresAt: { $gt: new Date() },
    }).select("+emailVerificationTokenHash +emailVerificationExpiresAt");

    if (!user) {
      return res.status(400).json({ message: "This verification link is invalid or expired. Request a new link." });
    }
    user.emailVerified = true;
    user.emailVerificationTokenHash = null;
    user.emailVerificationExpiresAt = null;
    await user.save();
    return res.json({ message: "Your email is verified. You can now sign in." });
  } catch (error) {
    console.error("Email verification failed:", error);
    return res.status(500).json({ message: "Unable to verify this email address" });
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



// 5. Forgot Password (Fixed Live Server Error)

export const ForgotPassword = async (req, res) => {
  try {
    const email = typeof req.body.email === "string" ? req.body.email.toLowerCase().trim() : "";
    if (!email) return res.status(400).json({ message: "Enter the email address for your account" });
    const user = await UserModel.findOne({ email });
    if (!user) return res.status(404).json({ message: "user not found " });
    if (!process.env.DOMAIN) {
      console.error("Password reset email cannot be generated: DOMAIN is not configured");
      return res.status(503).json({ message: "Password reset is not configured. Please contact support." });
    }

    const token = await jwt.sign(
      { id: user._id },
      process.env.FORGOT_TOKEN_SECRET,
      { expiresIn: "15m" }
    );
    const resetLink = new URL("/forgot-password", process.env.DOMAIN);
    resetLink.searchParams.set("token", token);

    try {
      await sendMail(
        email,
        "Password Reset Link ?",
        forgotPasswordTemplate(user.fullname, resetLink.toString())
      );
    } catch (mailError) {
      console.error("Password reset email failed:", mailError.message);
      return res.status(502).json({
        message: "Reset email could not be sent. Please try again later.",
      });
    }

    res.json({
      message: "Email sent successfully , Please check your email ",
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// 6. Verify Token

export const verifyToken = async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ message: "No token provided" });
    }

    const [type, token] = authHeader.split(" ");
    if (type !== "Bearer" || !token) {
      return res.status(401).json({ message: "Invalid token format" });
    }

    const payload = jwt.verify(token, process.env.FORGOT_TOKEN_SECRET);
    return res.status(200).json({
      message: "Verified successfully",
      user: payload,
    });
  } catch (error) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
};

// 7. Change Password

export const changePassword = async (req, res) => {

  try {

    const { password } = req.body;



    const encryptedPassword = await bcrypt.hash(password.toString(), 12);



    await UserModel.findByIdAndUpdate(req.user.id, {

      password: encryptedPassword,

    });



    res.status(200).json({ message: "Password changed successfully" });

  } catch (error) {

    res.status(500).json({ message: error.message });

  }

};



// 8. Get All Users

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
      .select("fullname mobile email emailVerified role status preferences ownerVerificationStatus ownerIdentityDocumentType ownerIdentityDocumentStatus ownerIdentityDocumentUploadedAt profilePhotoFilename")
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
    if (typeof req.body.mobile === "string") updates.mobile = req.body.mobile.trim();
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