// POST {action:"seal"|"day"|"cancel", day, email, text, name, tz}  Header: Authorization: Bearer <Firebase ID token>
// Keeps the letter only if the person asked for it to be emailed; it is deleted once sent.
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
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) return res.status(503).json({ error: "not set up" });
  let uid;
  try { uid = await verify((req.headers.authorization || "").replace(/^Bearer /, "")); } catch (e) { return res.status(401).json({ error: "sign in" }); }
  const b = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
  const ref = P.db().collection("letters").doc(uid);
  const day = Math.max(10, Math.min(30, parseInt(b.day, 10) || 20));
  try {
    if (b.action === "cancel") { await ref.delete(); return res.json({ ok: true }); }
    if (b.action === "day") { await ref.set({ day, sent: false }, { merge: true }); return res.json({ ok: true }); }
    const email = String(b.email || "").trim().slice(0, 120);
    const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    await ref.set({ day, tz: String(b.tz || "Africa/Lagos").slice(0, 60), name: String(b.name || "").slice(0, 40), email: ok ? email : null, text: ok ? String(b.text || "").slice(0, 20000) : null, sent: false, at: Date.now() });
    return res.json({ ok: true });
  } catch (e) { return res.status(500).json({ error: "failed" }); }
};
