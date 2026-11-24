const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "\"": "&quot;",
  "'": "&#39;",
}[character]));

export const emailSignupOtpTemplate = (code) => {
  const supportEmail = process.env.SENDER_EMAIL;
  const supportLink = supportEmail
    ? `<a href="mailto:${escapeHtml(supportEmail)}" style="color:#2563eb;text-decoration:none;font-weight:500;">Contact Support</a>`
    : "Contact Support";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Your Verification Code</title>
</head>
<body style="margin:0;padding:0;background-color:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  <table role="presentation" align="center" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color:#f3f4f6;padding:40px 15px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:460px;background-color:#ffffff;border-radius:16px;border:1px solid #e5e7eb;box-shadow:0 10px 25px rgba(0,0,0,0.05);overflow:hidden;">
          <tr>
            <td style="height:6px;background:linear-gradient(90deg,#2563eb 0%,#3b82f6 100%);"></td>
          </tr>
          <tr>
            <td align="center" style="padding:32px 30px 10px;">
              <div style="width:52px;height:52px;background-color:#eff6ff;border-radius:50%;line-height:52px;font-size:24px;margin:0 auto 16px;">&#128274;</div>
              <h1 style="margin:0;font-size:22px;font-weight:700;color:#111827;letter-spacing:-0.5px;">Verify Your Identity</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:10px 32px 32px;text-align:center;">
              <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#4b5563;">
                Use the One-Time Password (OTP) below to complete your verification. This code is valid for <strong style="color:#111827;">5 minutes</strong>.
              </p>
              <div style="background-color:#f8fafc;border:1.5px dashed #cbd5e1;border-radius:12px;padding:18px 20px;margin:0 auto 24px;">
                <span style="font-family:'Courier New',Courier,monospace;font-size:34px;font-weight:800;letter-spacing:8px;color:#2563eb;display:inline-block;padding-left:8px;">${escapeHtml(code)}</span>
              </div>
              <p style="margin:0;font-size:13px;line-height:1.5;background-color:#fef2f2;border-radius:8px;padding:10px 14px;color:#991b1b;">
                &#9888;&#65039; Never share this code with anyone. Our team will never ask for your OTP.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:0 32px;">
              <div style="height:1px;background-color:#f3f4f6;"></div>
            </td>
          </tr>
          <tr>
            <td align="center" style="background-color:#fafafa;padding:20px 30px;font-size:12px;line-height:1.6;color:#9ca3af;">
              If you didn't request this code, you can safely ignore this email.<br><br>
              &copy; 2026 <strong style="color:#6b7280;">Where Is My Room</strong>. All rights reserved.<br>
              Need help? ${supportLink}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
};
