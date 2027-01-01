// POST {action:"sub"|"unsub"|"time"|"test", sub, hour, tz, name, plan}  Header: Authorization: Bearer <Firebase ID token>
const P = require("./_push");
const PROJECT = "my-2027-journal";
const JWKS = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
let keys = null, keysAt = 0;
const b64 = s => Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64");
async function verify(token) {
  const [h, p, s] = String(token || "").split(".");
  if (!s) throw new Error("no token");
  const head = JSON.parse(b64(h).toString()), body = JSON.parse(b64(p).toString());
  const now = Date.now() / 1000;
  if (body.aud !== PROJECT || body.iss !== "https://securetoken.google.com/" + PROJECT || !body.sub || body.exp < now || body.iat > now + 60) throw new Error("bad token");
  if (!keys || Date.now() - keysAt > 3600e3) { keys = (await (await fetch(JWKS)).json()).keys; keysAt = Date.now(); }
  const jwk = keys.find(k => k.kid === head.kid);
  if (!jwk) throw new Error("unknown key");
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64(s), new TextEncoder().encode(h + "." + p));
  if (!ok) throw new Error("bad signature");
  return body.sub;
}
module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if (!process.env.FIREBASE_SERVICE_ACCOUNT || !process.env.VAPID_PRIVATE_KEY) return res.status(503).json({ error: "not set up" });
  let uid;
  try { uid = await verify((req.headers.authorization || "").replace(/^Bearer /, "")); } catch (e) { return res.status(401).json({ error: "sign in" }); }
  const b = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
  const ref = P.db().collection("push").doc(uid);
  const hour = Math.max(0, Math.min(23, parseInt(b.hour, 10) || 7));
  const tz = String(b.tz || "Africa/Lagos").slice(0, 60);
  try {
    if (b.action === "unsub") { await ref.set({ on: false, at: Date.now() }, { merge: true }); return res.json({ ok: true }); }
    if (b.action === "time") { await ref.set({ hour, tz, at: Date.now() }, { merge: true }); return res.json({ ok: true }); }
    const extra = {};
    if (typeof b.morning === "boolean") extra.morning = b.morning;
    if (typeof b.jon === "boolean") extra.jon = b.jon;
    if (b.jhour !== undefined) extra.jhour = Math.max(0, Math.min(23, parseInt(b.jhour, 10) || 21));
    if (b.action === "set") { await ref.set({ ...extra, ...(b.hour !== undefined ? { hour } : {}), tz, at: Date.now() }, { merge: true }); return res.json({ ok: true }); }
    const sub = b.sub;
    if (!sub || !sub.endpoint || !sub.keys) return res.status(400).json({ error: "no subscription" });
    await ref.set({ on: true, sub, hour, tz, name: String(b.name || "").slice(0, 40), plan: !!b.plan, ...extra, at: Date.now() }, { merge: true });
    if (b.action === "sub" || b.action === "test") {
      await P.send(sub, { title: "You're all set ✨", body: "This is how your nudges from Little Things will look.", url: "/signup", tag: "lt-test" });
    }
    return res.json({ ok: true });
  } catch (e) { return res.status(500).json({ error: "failed" }); }
};
