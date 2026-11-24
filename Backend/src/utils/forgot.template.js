const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "\"": "&quot;",
  "'": "&#39;",
}[character]));

export const forgotPasswordTemplate = (fullname, link) => `
  <div style="font-family:Arial,sans-serif;max-width:560px;margin:32px auto;padding:24px;color:#1f2937">
    <h1>Where Is My Room</h1>
    <p>Hello ${escapeHtml(fullname)},</p>
    <p>Use this link to reset your password. It expires in 15 minutes.</p>
    <p><a href="${escapeHtml(link)}">Reset my password</a></p>
    <p>If you did not request this, you can ignore this email.</p>
  </div>
`;
