// Little Things: makes a calendar file so the phone's calendar can add a reminder.
// Example: /api/reminder?t=21:00&d=20261227&daily=1&title=Time%20to%20journal
module.exports = (req, res) => {
  const q = req.query || {};
  const clean = (s, n) => String(s || "").replace(/[\r\n]+/g, " ").replace(/[\\;,]/g, m => "\\" + m).slice(0, n);
  const t = /^\d{1,2}:\d{2}$/.test(q.t || "") ? q.t : "21:00";
  const [h, m] = t.split(":").map(Number);
  const d = /^\d{8}$/.test(q.d || "") ? q.d : new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const pad = x => String(x).padStart(2, "0");
  const start = `${d}T${pad(h)}${pad(m)}00`;
  const endMin = h * 60 + m + 15;
  const end = `${d}T${pad(Math.floor(endMin / 60) % 24)}${pad(endMin % 60)}00`;
  const daily = q.daily !== "0";
  const title = clean(q.title || "Time to journal", 120);
  const desc = clean(q.desc || "The beauty of living is in the little details. Open Little Things: https://journal.theladybirdmedia.com/", 600);
  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//TheLadyBird Media//Little Things//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:little-things-${d}-${pad(h)}${pad(m)}-${Date.now()}@theladybirdmedia.com`,
    `DTSTAMP:${stamp}`, `DTSTART:${start}`, `DTEND:${end}`,
    ...(daily ? ["RRULE:FREQ=DAILY;UNTIL=20271231T235959Z"] : []),
    `SUMMARY:${title}`, `DESCRIPTION:${desc}`, "URL:https://journal.theladybirdmedia.com/",
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${title}`, "TRIGGER:-PT0M", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR", ""
  ].join("\r\n");
  res.setHeader("Content-Type", "text/calendar; charset=utf-8");
  res.setHeader("Content-Disposition", 'inline; filename="little-things-reminder.ics"');
  res.setHeader("Cache-Control", "no-store");
  res.status(200).send(ics);
};
