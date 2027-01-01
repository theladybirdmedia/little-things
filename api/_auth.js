// Verifies a Firebase ID token and returns its claims (uid in .sub, .email).
const PROJECT = "my-2027-journal";
const JWKS = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
let keys = null, keysAt = 0;
const b64 = s => Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64");
async function claims(token) {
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
  return body;
}
module.exports = { claims };
