// Opens sealed letters on their day: emails the letter (if asked), sends a notification, then deletes the stored text.
const P = require("./_push");
const esc = s => String(s || "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let tx = null;
function mailer() {
  if (tx) return tx;
  if (!process.env.GMAIL_APP_PASSWORD) return null;
  tx = require("nodemailer").createTransport({ service: "gmail", auth: { user: process.env.GMAIL_USER || "theladybirdng@gmail.com", pass: process.env.GMAIL_APP_PASSWORD.replace(/\s/g, "") } });
  return tx;
}
function html(name, text) {
  return `<div style="display:none;max-height:0;overflow:hidden">You wrote this at the start of 2027. It's finally time to read it.</div><div style="background:#f6f1e7;padding:32px 16px;font-family:Georgia,serif;color:#2e3320">
<div style="max-width:520px;margin:0 auto;background:#fffdf8;border-radius:18px;padding:32px 28px">
<p style="margin:0 0 6px;font:600 12px Arial,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#8a8f5a">Little Things journal</p>
<h1 style="margin:0 0 18px;font-size:24px;font-weight:normal">💌 A letter from January you</h1>
<p style="margin:0 0 22px;font:15px/1.5 Arial,sans-serif;color:#6b6f55">${name ? esc(name) + ", you" : "You"} wrote this at the start of 2027. Read it slowly.</p>
<div style="white-space:pre-wrap;font-size:18px;line-height:1.6">${esc(text)}</div>
<p style="margin:28px 0 0;font:14px Arial,sans-serif"><a href="https://journal.theladybirdmedia.com/signup" style="color:#5b6b2e">Open your journal</a></p>
</div></div>`;
}
async function run() {
  const db = P.db(), snap = await db.collection("letters").where("sent", "==", false).get();
  let opened = 0;
  for (const doc of snap.docs) {
    const d = doc.data(), L = P.localParts(d.tz || "Africa/Lagos");
    const day = `2027-12-${String(d.day || 20).padStart(2, "0")}`;
    if (L.date < day || (L.date === day && L.hour < 9)) continue;
    const m = d.email && d.text ? mailer() : null;
    if (d.email && d.text && !m) continue; // email not set up yet: wait, don't lose it
    try {
      if (m) await m.sendMail({ from: `"Little Things" <${process.env.GMAIL_USER || "theladybirdng@gmail.com"}>`, to: d.email, subject: "💌 A letter from January you", text: d.text + "\n\nOpen your journal: https://journal.theladybirdmedia.com/signup", html: html(d.name, d.text) });
    } catch (e) { continue; }
    try {
      const p = await db.collection("push").doc(doc.id).get();
      if (p.exists && p.get("sub")) await P.send(p.get("sub"), { title: "💌 Your letter is here", body: "A letter from January you is waiting in your journal.", tag: "letter" });
    } catch (e) {}
    await doc.ref.set({ sent: true, sentAt: Date.now(), text: null, email: null }, { merge: true });
    opened++;
  }
  return opened;
}
// Sends a sample letter to the journal's own inbox only, to check email works. At most once every 5 minutes.
async function test() {
  const db = P.db(), meta = db.collection("meta").doc("lettertest");
  if (Date.now() - ((await meta.get()).get("at") || 0) < 5 * 60e3) return "wait";
  const m = mailer(); if (!m) return "no password";
  await meta.set({ at: Date.now() });
  const to = process.env.GMAIL_USER || "theladybirdng@gmail.com";
  const text = "Dear December me,\n\nThis is a test letter from Little Things. If you can read this, letters will reach people's inboxes in December.\n\nSee you then.";
  await m.sendMail({ from: `"Little Things" <${to}>`, to, subject: "💌 A letter from January you", text, html: html("Chidubem", text) });
  return "sent";
}
module.exports = { run, test, mailer };
