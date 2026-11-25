import {model, Schema} from 'mongoose';
import bcrypt from "bcrypt";

const userschema = new Schema({
  fullname: {
    type: String,
    required: true,
    lowercase: true,
    trim: true
  },
  mobile: {
    type: String,
    required: false,
    trim: true
  },
  phoneNumber: {
    type: String,
    trim: true,
    unique: true,
    sparse: true,
  },
  firebaseUid: {
    type: String,
    select: false,
    unique: true,
    sparse: true,
  },
  phoneVerified: {
    type: Boolean,
    default: false,
  },
  email: {
    type: String,
    trim: true,
    lowercase: true,
    unique: true,
    sparse: true,
  },
  emailVerified: {
    type: Boolean,
    default: true,
  },
  profilePhotoFilename: {
    type: String,
    select: false,
    default: null,
  },
  ownerIdentityDocumentType: {
    type: String,
    enum: ["pan", "aadhaar", "voter_id", null],
    default: null,
  },
  ownerIdentityDocumentStatus: {
    type: String,
    enum: ["not_submitted", "pending", "approved", "rejected"],
    default: "not_submitted",
  },
  ownerIdentityDocumentEncrypted: {
    type: Buffer,
    select: false,
    default: null,
  },
  ownerIdentityDocumentMimeType: {
    type: String,
    select: false,
    default: null,
  },
  ownerIdentityDocumentUploadedAt: {
    type: Date,
    default: null,
  },
  ownerIdentityDocumentReviewedAt: {
    type: Date,
    default: null,
  },
  ownerIdentityDocumentReviewedBy: {
    type: Schema.Types.ObjectId,
    ref: "User",
    select: false,
    default: null,
  },
  password: {
    type: String,
    trim: true,
    minlength: 8
  },
  status: {
    type: Boolean,
    default: true
  },
  ownerVerificationStatus: {
    type: String,
    enum: ["not_requested", "pending", "approved", "rejected"],
    default: "not_requested",
  },
  ownerVerificationReviewedAt: {
    type: Date,
    default: null,
  },
  ownerVerificationReviewedBy: {
    type: Schema.Types.ObjectId,
    ref: "User",
    default: null,
  },
  role: {
    type: String,
    default: "tenant",
    required: true,
    trim: true,
    enum: ["user", "tenant", "owner", "admin"]
  },
  favorites: {
    type: [{ type: Schema.Types.ObjectId, ref: "Property" }],
    default: []
  },
  preferences: {
    city: { type: String, trim: true, default: "" },
    maxRent: { type: Number, min: 0 }
  }
}, { timestamps: true });

userschema.pre('save', async function(next) {
  if (!this.isModified('password') || !this.password) return next();
  const hashedPass = await bcrypt.hash(this.password.toString(), 12);
  this.password = hashedPass;
  next();
});

const UserModel = model('User', userschema);
export default UserModel;
