import { model, Schema } from "mongoose";

const emailSignupOtpSchema = new Schema({
  email: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    unique: true,
  },
  codeHash: {
    type: String,
    required: true,
    select: false,
  },
  attempts: {
    type: Number,
    default: 0,
    min: 0,
  },
  expiresAt: {
    type: Date,
    required: true,
    index: { expires: 0 },
  },
}, { timestamps: true });

const EmailSignupOtpModel = model("EmailSignupOtp", emailSignupOtpSchema);
export default EmailSignupOtpModel;
