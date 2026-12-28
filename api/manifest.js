// Little Things: a home-screen manifest in the journal colour the person picked.
const T = { burgundy: "#ffe6da", blush: "#fff0e6", lavender: "#fdeee6", terracotta: "#fff0de", sage: "#f6f3df", forest: "#f3f6e4", navy: "#fff1dc", charcoal: "#f6f1ea", ocean: "#eaf4f7", lagoon: "#ebf6f2" };
module.exports = (req, res) => {
  let t = String(new URL(req.url, "http://x").searchParams.get("t") || "burgundy").toLowerCase();
  if (!T[t]) t = "burgundy";
  res.setHeader("content-type", "application/manifest+json");
  res.setHeader("cache-control", "public, max-age=3600");
  res.status(200).send(JSON.stringify({
    name: "Little Things", short_name: "Little Things", description: "Your 2027 journal",
    start_url: "/signup", scope: "/", display: "standalone",
    background_color: T[t], theme_color: T[t],
    icons: [
      { src: `/icons/${t}-192.png`, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: `/icons/${t}-512.png`, sizes: "512x512", type: "image/png", purpose: "any" }
    ]
  }));
};
