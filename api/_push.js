// Shared helpers for morning notifications (not a route: Vercel skips files starting with _).
const admin = require("firebase-admin");
const webpush = require("web-push");
const crypto = require("crypto");
let ready = false;
function init() {
  if (ready) return;
  const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || "{}");
  if (!admin.apps.length) admin.initializeApp({ credential: admin.credential.cert(sa) });
  webpush.setVapidDetails("mailto:theladybirdng@gmail.com", process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
  ready = true;
}
const db = () => { init(); return admin.firestore(); };
const cronKey = () => crypto.createHash("sha256").update(String(process.env.VAPID_PRIVATE_KEY || "") + ":little-things-cron").digest("hex");
function localParts(tz) {
  let f;
  try { f = new Intl.DateTimeFormat("en-GB", { timeZone: tz || "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hour12: false }); }
  catch (_) { f = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hour12: false }); }
  const p = Object.fromEntries(f.formatToParts(new Date()).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: +p.hour % 24 };
}
const LINES_PLAN = [
  "Your 3 little steps for today are ready. Small steps, big year.",
  "Today's little steps are waiting on your Home screen.",
  "3 small steps today. That's how big years are built."
];
const LINES_JOURNAL = [
  "Your journal is waiting. Even 2 minutes counts today.",
  "A new page is waiting for you. Write one little thing.",
  "Notice the little things today, then write them down."
];
function message(d, date) {
  const n = String(d.name || "").split(" ")[0].slice(0, 30);
  const L = d.plan ? LINES_PLAN : LINES_JOURNAL;
  const i = parseInt(date.replace(/-/g, ""), 10) % L.length;
  return { title: `Good morning${n ? ", " + n : ""} ☀️`, body: L[i], url: "/signup" };
}
const LINES_J = [
  "How was your day? Even 2 minutes counts.",
  "Write down one little thing from today.",
  "What made you smile today? Save it before you forget.",
  "Before you sleep, keep today's little moments.",
  "Your journal is waiting. Just one line is enough."
];
function jmessage(d, date, jh) {
  const n = String(d.name || "").split(" ")[0].slice(0, 30);
  const i = parseInt(date.replace(/-/g, ""), 10) % LINES_J.length;
  return { title: `Time to journal${n ? ", " + n : ""} ${jh >= 18 || jh < 5 ? "🌙" : "✍🏾"}`, body: LINES_J[i], url: "/signup", tag: "lt-journal" };
}
async function send(sub, payload) {
  init();
  return webpush.sendNotification(sub, JSON.stringify(payload), { TTL: 6 * 3600 });
}
module.exports = { init, db, cronKey, localParts, message, jmessage, send, admin };
