// Records that someone wrote in their journal this week. Only the week is stored, never what they wrote.
// POST {week:"YYYY-MM-DD" (the Monday), day:"YYYY-MM-DD"}  Header: Authorization: Bearer <Firebase ID token>
const P = require("./_push"), { claims } = require("./_auth");
module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  let c; try { c = await claims((req.headers.authorization || "").replace(/^Bearer /, "")); } catch (e) { return res.status(401).json({ error: "sign in" }); }
  const b = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
  const ok = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ""));
  if (!ok(b.week) || !ok(b.day)) return res.status(400).json({ error: "bad request" });
  try {
    await P.db().collection("activity").doc(c.sub).set({ weeks: P.admin.firestore.FieldValue.arrayUnion(b.week), days: P.admin.firestore.FieldValue.arrayUnion(b.day), last: b.day }, { merge: true });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: "failed" }); }
};
