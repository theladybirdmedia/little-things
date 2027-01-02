// Emails a person their own recovery code, to the email they signed in with. The code is never stored.
const { claims } = require("./_auth");
const P = require("./_push");
const { mailer } = require("./_letters");
module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  let c;
  try { c = await claims((req.headers.authorization || "").replace(/^Bearer /, "")); } catch (e) { return res.status(401).json({ error: "sign in" }); }
  const code = String((req.body && req.body.code) || "").trim();
  if (!c.email || !/^[A-Za-z0-9-]{8,80}$/.test(code)) return res.status(400).json({ error: "bad request" });
  const m = mailer(); if (!m) return res.status(503).json({ error: "email not set up" });
  P.init(); const ref = P.db().collection("meta").doc("rcmail_" + c.sub);
  if (Date.now() - (((await ref.get()).get("at")) || 0) < 2 * 60e3) return res.status(429).json({ error: "wait" });
  await ref.set({ at: Date.now() });
  const from = process.env.GMAIL_USER || "theladybirdng@gmail.com";
  await m.sendMail({ from: `"Little Things" <${from}>`, to: c.email, subject: "🔒 Your Little Things recovery code",
    text: `Your recovery code:\n\n${code}\n\nKeep this email. If you ever forget your journal password, this code opens your old entries.\n\nHow to use it: type all 16 letters and numbers. Dashes and small letters are fine.\nTip: save it in 2 places, like your email and your Google Drive.\nKeep it private. Don't share it with anyone, not even us.\n\nhttps://journal.theladybirdmedia.com/signup`,
    html: `<div style="background:#f6f1e7;padding:32px 16px;font-family:Arial,sans-serif;color:#2e3320"><div style="max-width:480px;margin:0 auto;background:#fffdf8;border-radius:18px;padding:28px"><p style="margin:0 0 6px;font:600 12px Arial;letter-spacing:.12em;text-transform:uppercase;color:#8a8f5a">Little Things journal</p><h1 style="margin:0 0 14px;font:normal 22px Georgia,serif">Your recovery code</h1><p style="font:19px/1.4 monospace;letter-spacing:.04em;white-space:nowrap;background:#f2eee4;border-radius:12px;padding:14px;text-align:center;margin:0 0 16px">${code}</p><p style="font-size:14px;line-height:1.55;margin:0 0 12px">Keep this email. If you ever forget your journal password, this code opens your old entries.</p><p style="font-size:14px;line-height:1.55;margin:0 0 12px"><b>How to use it:</b> type all 16 letters and numbers. Dashes and small letters are fine.</p><p style="font-size:14px;line-height:1.55;margin:0;color:#c8412e"><b>Tip:</b> save it in 2 places, like your email and your Google Drive.<br><b>Keep it private.</b> Don't share it with anyone, not even us.</p></div></div>` });
  res.json({ ok: true });
};
