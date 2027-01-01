// Little Things: turns a 2027 goal into questions, then into a plan, using Gemini.
// POST JSON {mode:"questions"|"plan"|"section", area, goal, answers, section, plan, today}
// Header: Authorization: Bearer <Firebase ID token>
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

const cut = (v, n) => String(v == null ? "" : v).slice(0, n);
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const STYLE = `You are the planning helper inside Little Things, a gentle personal journal for 2027 made in Nigeria by Chidubem Gabson.
Write in warm, plain British English. Short sentences. No jargon, no hype, no emojis, no shaming.
Use Nigerian context where it fits (naira ₦, local realities), but never assume details the person didn't give.
Every task must be concrete and doable, e.g. "Walk for 30 minutes", "Read 10 pages of your course material", "Put ₦5,000 in your savings account". Never vague tasks like "Work on my business" or "Study more".`;

function promptFor(b) {
  const goal = cut(b.goal || "focus", 300), area = cut(b.area, 40);
  const ans = (Array.isArray(b.answers) ? b.answers : []).slice(0, 8).map(a => `Q: ${cut(a.q, 200)}\nA: ${cut(a.a, 600)}`).join("\n");
  const today = cut(b.today, 10) || new Date().toISOString().slice(0, 10);
  if (b.mode === "focus") {
    const G = (Array.isArray(b.areas) ? b.areas : []).slice(0, 6).map(a => `${cut(a.area, 40)}:\n` + (a.goals || []).slice(0, 3).map((g, i) => `  ${i}. ${cut(g, 300)}`).join("\n")).join("\n");
    return `${STYLE}

Someone wrote these 2027 goals, grouped by area of life:
${G}

Goals 0 and 1 in each area are their two main goals. Goal 2, if present, is optional.
For each area, decide how their goals fit together, and never drop a goal:
1. Same goal said in different ways: merge them into one goal.
2. Different goals that compete for the same money, time or energy (for example saving money and paying off a debt): make ONE combined goal that does both in a sensible order or side by side, e.g. "Pay off my ₦300,000 debt, then save ₦1,000,000". Keep their numbers.
3. Goals that have nothing to do with each other (for example a new job and learning French): keep them as separate goals.
Each goal you return must be specific, in their own words where possible, and under 14 words.
Return JSON: {"areas":[{"area":"Finance","goals":[{"goal":"...","parts":[0,1]}]}]}
"parts" lists which of their goals (0, 1, 2) each returned goal covers. Every goal they wrote must appear in exactly one "parts" list.`;
  }
  if (b.mode === "questions") return `${STYLE}

The person wrote this 2027 goal in the "${area}" area of life: "${goal}".
${ans ? "About them:\n" + ans + "\nDon't ask anything this already answers.\n" : ""}Ask only the questions you truly need to make a realistic, personal plan for this goal. Between 2 and 4 questions.
Most important: find out where they are starting from, so the plan doesn't assume things. For example:
- Education: have they applied, been admitted, or already started? Which stage (coursework, project, exams)? When does it end?
- Finance: where their money comes from, roughly how much they earn each month, how much they can set aside, any debts or savings already.
- Any goal that costs money (a new apartment, a car, rent, school fees, a wedding, travel, starting a business): ALWAYS ask roughly how much they earn each month (say a rough range is fine), and how much they've saved towards it so far. Without this the plan can't be realistic.
- Career or business: what they do now and what the next step looks like for them.
- Relationships: their current situation (single, dating, married, family) and what they want to change.
- Health or fitness: their current level, and anything that limits them.
- Faith or personal growth: what they already do and what they want more of.
Also consider, only if needed: what exactly they want (if vague), when they want it by (if not stated), how much time they can give.
Skip anything the goal already answers.
Every question must be straightforward and practical: something they can answer in one short line, with a fact, a number, a date, a yes or no, or a simple choice.
Only ask what changes the daily steps. No deep or emotional questions, no "why", no "how do you feel", nothing they need to think hard about.
Each question under 12 words, warm and simple, in the voice of a friend. Give a short, realistic example answer as a hint, e.g. "e.g. ₦80,000 a month".
Return JSON: {"questions":[{"q":"...","hint":"e.g. ..."}]}`;
  const base = `${STYLE}

Today is ${today}. The plan covers January to December 2027 (or ends earlier if the goal is reached sooner).
Area of life: ${area}
Goal: "${goal}"
${(Array.isArray(b.parts) && b.parts.length > 1) ? "This goal brings together several things they wrote:\n" + b.parts.slice(0, 3).map(x => "- " + cut(x, 300)).join("\n") + "\nPlan them so they don't fight each other: do them in a sensible order or side by side, sharing their money and time realistically. If both can't fully fit in the year, say so kindly in the summary and keep the targets honest. A quarter or month objective can mention both, e.g. \"Pay off ₦150k debt, save ₦50k\".\n" : ""}${ans ? "What they told you:\n" + ans : ""}`;
  const schema = `{
 "summary": "one encouraging sentence about the plan",
 "quarters": [{"q":1,"objective":"the quarter's target in under 8 words, with a number where it fits","milestones":["..."],"outcome":"...","measure":"how they'll know, with a number"}],
 "months": [{"m":1,"objective":"one clear monthly target in under 8 words","tasks":["one-off actions for this month, each doable in one sitting"],"progress":"what done looks like by month end"}],
 "rhythm": [{"task":"specific repeatable action","days":[1,3,5],"from":1,"to":12}]
}
Rules: "q" is 1-4. "m" is 1-12 (1 = January). "days" uses 0=Sunday..6=Saturday.
"rhythm" holds 1 to 3 small repeated actions (habits). Together they should give the goal something to do on at least 3 different days a week, without needing every day. "from"/"to" are the months they run.
Each month has 0 to 4 one-off tasks. They'll be spread across the month's days, so make each one small and doable in under an hour.
Start doing from day one: real action begins in the first week of January. Any setting-up (research, opening an account, choosing a book) fits in the first one or two weeks only, and the rest of January is already doing.
Every quarter, including Quarter 1, must produce a measurable result. Never make a quarter just for planning or preparing.
Only include the quarters and months the goal actually needs. It's fine to finish early.
Keep everything achievable within the time they said they have. Every month must serve its quarter, and every quarter the goal.`;
  if (b.mode === "section") {
    const which = b.section && b.section.kind === "month" ? `month ${+b.section.m} (${MONTHS[(+b.section.m || 1) - 1]})` : `quarter ${+((b.section || {}).q) || 1}`;
    return `${base}

Here is their current plan as JSON: ${cut(JSON.stringify(b.plan || {}), 12000)}
Rewrite only ${which} with a fresh, better version that still fits the rest of the plan.
Return JSON in this shape: ${b.section && b.section.kind === "month" ? '{"month":{"m":..,"objective":..,"tasks":[..],"progress":..}}' : '{"quarter":{"q":..,"objective":..,"milestones":[..],"outcome":..,"measure":..}}'}`;
  }
  return `${base}

Make a practical execution plan. Return JSON in exactly this shape:
${schema}`;
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const KEY = process.env.GEMINI_API_KEY;
  if (!KEY) return res.status(503).json({ error: "not set up" });
  try { await verify((req.headers.authorization || "").replace(/^Bearer\s+/i, "")); }
  catch (e) { return res.status(401).json({ error: "sign in again" }); }
  const b = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
  if (!["focus", "questions", "plan", "section"].includes(b.mode) || (b.mode !== "focus" && !cut(b.goal, 300).trim()) || (b.mode === "focus" && !Array.isArray(b.areas))) return res.status(400).json({ error: "bad request" });
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": KEY },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: promptFor(b) }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.6, maxOutputTokens: b.mode === "plan" ? 16000 : 4000 }
      })
    });
    const j = await r.json();
    if (!r.ok) return res.status(r.status === 429 ? 429 : 502).json({ error: r.status === 429 ? "busy" : "ai error" });
    const txt = (((j.candidates || [])[0] || {}).content || {}).parts?.map(p => p.text || "").join("") || "";
    const out = JSON.parse(txt.replace(/^```json\s*|```\s*$/g, ""));
    return res.status(200).json(out);
  } catch (e) {
    return res.status(502).json({ error: "ai error" });
  }
};
