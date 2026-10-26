const escapeHtml = (value) => String(value)
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#039;");

export const emailVerificationTemplate = (fullname, link) => `
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>Verify your email</title>
  </head>
  <body style="margin:0;padding:24px;background:#f4f6f8;font-family:Arial,sans-serif;color:#1f2937">
    <main style="max-width:560px;margin:auto;padding:28px;background:#fff;border-radius:12px">
      <h1 style="margin-top:0">Where Is My Room</h1>
      <p>Hi ${escapeHtml(fullname)},</p>
      <p>Please verify your email address to finish creating your account. This link expires in 24 hours.</p>
      <p style="margin:28px 0">
        <a href="${escapeHtml(link)}" style="padding:12px 20px;background:#0f766e;color:#fff;text-decoration:none;border-radius:8px">
          Verify email address
        </a>
      </p>
      <p>If the button does not work, open this link:</p>
      <p style="word-break:break-all"><a href="${escapeHtml(link)}">${escapeHtml(link)}</a></p>
      <p>If you did not create this account, you can ignore this email.</p>
    </main>
  </body>
</html>
`;
