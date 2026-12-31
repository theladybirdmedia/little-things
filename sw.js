// Little Things: receives morning notifications and opens the journal when tapped.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data && e.data.text() }; }
  const title = d.title || "Little Things";
  e.waitUntil(self.registration.showNotification(title, {
    body: d.body || "Your journal is waiting for you.",
    icon: "/icons/forest-192.png",
    badge: "/icons/forest-192.png",
    tag: d.tag || "lt-morning",
    data: { url: d.url || "/signup" }
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/signup";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
    for (const c of list) { if (c.url.includes("/signup") && "focus" in c) return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
