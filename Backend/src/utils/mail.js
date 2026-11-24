import nodemailer from "nodemailer";

export const sendMail = async (email, subject, html) => {
  if (!process.env.SENDER_EMAIL) {
    throw new Error("SENDER_EMAIL is required");
  }

  if (process.env.RESEND_API_KEY) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: `Where Is My Room <${process.env.SENDER_EMAIL}>`,
        to: [email],
        subject,
        html,
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      throw new Error(`Resend API returned ${response.status}`);
    }
    return;
  }

  if (!process.env.SENDER_PASSWORD) {
    throw new Error("SENDER_PASSWORD is required when RESEND_API_KEY is not configured");
  }
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.SENDER_EMAIL,
      pass: process.env.SENDER_PASSWORD,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
  await transporter.sendMail({
    from: process.env.SENDER_EMAIL,
    to: email,
    subject,
    html,
  });
};
