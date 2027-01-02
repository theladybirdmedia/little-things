// Counts page visits per day and where people came from. Numbers only, nothing personal.
const P = require("./_push");
module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).end();
  let b = req.body || {}; if (typeof b === "string") { try { b = JSON.parse(b) } catch (e) { b = {} } }
  const from = /^[a-z0-9_-]{1,24}$/.test(String(b.from || "")) ? b.from : "direct";
  const day = /^\d{4}-\d{2}-\d{2}$/.test(String(b.day || "")) ? b.day : new Date().toISOString().slice(0, 10);
  const page = b.page === "signup" ? "signup" : "landing";
  try {
    P.init(); const inc = P.admin.firestore.FieldValue.increment(1);
    const data = { [page]: inc }; if (b.first) data.src = { [from]: inc };
    await P.db().collection("visits").doc(day).set(data, { merge: true });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: "failed" }); }
};
