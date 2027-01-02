// Owner-only: how many people wrote each week. Counts only.
const P = require("./_push"), { claims } = require("./_auth");
const OWNERS = (process.env.OWNER_EMAILS || "theladybirdng@gmail.com").split(",").map(s => s.trim().toLowerCase());
module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  let c; try { c = await claims((req.headers.authorization || "").replace(/^Bearer /, "")); } catch (e) { return res.status(401).json({ error: "sign in" }); }
  if (!c.email || !c.email_verified || !OWNERS.includes(String(c.email).toLowerCase())) return res.status(403).json({ error: "not allowed" });
  try {
    const snap = await P.db().collection("activity").get();
    const weeks = {}, days = {};
    snap.forEach(d => { const x = d.data(); (x.weeks || []).forEach(w => weeks[w] = (weeks[w] || 0) + 1); (x.days || []).forEach(k => days[k] = (days[k] || 0) + 1); });
    const vs = await P.db().collection("visits").orderBy("__name__", "desc").limit(60).get();
    const visits = {}; vs.forEach(d => { const x = d.data(); visits[d.id] = { landing: x.landing || 0, signup: x.signup || 0, src: x.src || {} }; });
    res.json({ people: snap.size, weeks, days, visits });
  } catch (e) { res.status(500).json({ error: "failed" }); }
};
