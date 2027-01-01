// Sends the morning nudge to everyone whose local time is inside their chosen hour window.
// Called every hour by the GitHub Actions schedule. Safe to call anytime: it only sends to people
// whose morning window is now and who haven't had today's nudge, and it runs at most every 10 minutes.
const P = require("./_push");
module.exports = async (req, res) => {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT || !process.env.VAPID_PRIVATE_KEY) return res.status(503).json({ error: "not set up" });
  const db = P.db(), meta = db.collection("meta").doc("pushrun");
  const last = (await meta.get()).get("at") || 0;
  if (Date.now() - last < 10 * 60e3) return res.json({ ok: true, waited: true });
  await meta.set({ at: Date.now() });
  const snap = await db.collection("push").where("on", "==", true).get();
  let sent = 0, gone = 0, skipped = 0;
  await Promise.all(snap.docs.map(async doc => {
    const d = doc.data(), L = P.localParts(d.tz), h = Number.isFinite(d.hour) ? d.hour : 7, jh = Number.isFinite(d.jhour) ? d.jhour : 21;
    const due = [];
    if (d.morning !== false && d.last !== L.date && L.hour >= h && L.hour <= h + 2) due.push(["last", P.message(d, L.date)]);
    if (d.jon && d.lastJ !== L.date && L.hour >= jh && L.hour <= jh + 2) due.push(["lastJ", P.jmessage(d, L.date, jh)]);
    if (!due.length) { skipped++; return; }
    for (const [k, msg] of due) {
      try { await P.send(d.sub, msg); sent++; await doc.ref.set({ [k]: L.date }, { merge: true }); }
      catch (e) {
        if (e && (e.statusCode === 404 || e.statusCode === 410)) { gone++; await doc.ref.set({ on: false, gone: Date.now() }, { merge: true }); return; }
      }
    }
  }));
  let letters = 0;
  try { letters = await require("./_letters").run(); } catch (e) {}
  res.json({ ok: true, sent, gone, skipped, total: snap.size, letters });
};
