import Stripe from "stripe";
import UserModel from "../user/user.model.js";

const getStripeClient = () => {
  if (!process.env.STRIPE_SECRET_KEY) {
    return null;
  }
  return new Stripe(process.env.STRIPE_SECRET_KEY);
};

const mapStripeStatus = (status) => {
  if (["requires_input", "processing", "verified", "canceled"].includes(status)) {
    return status;
  }

















































































  return "requires_input";
};

const saveVerificationStatus = async (session) => {
  const userId = session.metadata?.userId;
  if (!userId || !session.id) return;

  const status = mapStripeStatus(session.status);
  const filter = {
    _id: userId,
    role: "owner",
    ownerIdentityVerificationSessionId: session.id,
  };
  if (status !== "verified") filter.ownerIdentityVerificationStatus = { $ne: "verified" };
  await UserModel.findOneAndUpdate(filter, { ownerIdentityVerificationStatus: status });
};

export const createOwnerIdentitySession = async (req, res) => {
  try {
    if (req.user.role !== "owner") {
      return res.status(403).json({ message: "Only owner accounts can verify an owner identity" });
    }
    const stripe = getStripeClient();
    if (!stripe) {
      return res.status(503).json({ message: "Stripe Identity is not configured. Add STRIPE_SECRET_KEY to Backend/.env." });
    }
    if (!process.env.DOMAIN) {
      return res.status(503).json({ message: "DOMAIN is required to start identity verification" });
    }
    const frontendUrl = new URL(process.env.DOMAIN);
    if (!["http:", "https:"].includes(frontendUrl.protocol)) {
      return res.status(503).json({ message: "DOMAIN must use HTTP or HTTPS" });
    }

    const user = await UserModel.findById(req.user.id);
    if (!user || !user.status) return res.status(401).json({ message: "Account is unavailable" });
    if (user.ownerIdentityVerificationStatus === "verified") {
      return res.status(409).json({ message: "Your government ID has already been verified" });
    }

    const returnUrl = new URL("/app", frontendUrl);
    returnUrl.searchParams.set("identity", "returned");
    const session = await stripe.identity.verificationSessions.create({
      type: "document",
      options: {
        document: {
          require_matching_selfie: false,
        },
      },
      metadata: { userId: String(user._id) },
      return_url: returnUrl.toString(),
    });
    if (!session.url) {
      throw new Error("Stripe did not return a hosted verification URL");
    }

    user.ownerIdentityVerificationSessionId = session.id;
    user.ownerIdentityVerificationStatus = mapStripeStatus(session.status);
    await user.save();
    return res.status(201).json({ url: session.url, status: user.ownerIdentityVerificationStatus });
  } catch (error) {
    console.error("Stripe Identity session creation failed:", error.message);
    return res.status(502).json({ message: "Unable to start government ID verification. Please try again later." });
  }
};

export const getOwnerIdentityStatus = async (req, res) => {
  try {
    if (req.user.role !== "owner") {
      return res.status(403).json({ message: "Only owner accounts can view owner identity status" });
    }
    const stripe = getStripeClient();
    if (!stripe) {
      return res.status(503).json({ message: "Stripe Identity is not configured. Add STRIPE_SECRET_KEY to Backend/.env." });
    }
    const user = await UserModel.findById(req.user.id)
      .select("+ownerIdentityVerificationSessionId");
    if (!user || !user.status) return res.status(401).json({ message: "Account is unavailable" });
    if (user.ownerIdentityVerificationStatus === "verified") {
      return res.json({ status: "verified" });
    }
    if (!user.ownerIdentityVerificationSessionId) {
      return res.json({ status: user.ownerIdentityVerificationStatus });
    }

    const session = await stripe.identity.verificationSessions.retrieve(
      user.ownerIdentityVerificationSessionId,
    );
    await saveVerificationStatus(session);
    const updatedUser = await UserModel.findById(req.user.id).select("ownerIdentityVerificationStatus");
    if (!updatedUser) return res.status(401).json({ message: "Account is unavailable" });
    return res.json({ status: updatedUser.ownerIdentityVerificationStatus });
  } catch (error) {
    console.error("Stripe Identity status lookup failed:", error.message);
    return res.status(502).json({ message: "Unable to refresh government ID verification status" });
  }
};

export const stripeIdentityWebhook = async (req, res) => {
  const stripe = getStripeClient();
  const webhookSecret = process.env.STRIPE_IDENTITY_WEBHOOK_SECRET;
  if (!stripe || !webhookSecret) {
    return res.status(503).send("Stripe Identity webhook is not configured");
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, req.headers["stripe-signature"], webhookSecret);
  } catch (error) {
    console.error("Stripe Identity webhook signature validation failed:", error.message);
    return res.status(400).send("Invalid webhook signature");
  }

  if (event.type.startsWith("identity.verification_session.")) {
    try {
      await saveVerificationStatus(event.data.object);
    } catch (error) {
      console.error("Stripe Identity webhook status update failed:", error);
      return res.status(500).send("Unable to update verification status");
    }
  }
  return res.json({ received: true });
};
