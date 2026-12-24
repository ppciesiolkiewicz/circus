import type { NextConfig } from "next";

// The old static pages live in public/ unchanged. These rewrites keep their
// old URLs working: a folder serves its index.html, as Vercel did before.
const STATIC_FOLDERS = ["creature", "dev", "looper", "fingerville", "led-staff"];

const nextConfig: NextConfig = {
  // Phones on the same wifi reach the dev server by LAN IP.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*", "*.local"],
  // Folder pages load style.css and app.js relative to the URL, so they
  // must keep their trailing slash: /creature → /creature/, never back.
  // The /creature → /creature/ redirect is in proxy.js (config redirects
  // can't tell the two apart once trailing-slash handling is off).
  skipTrailingSlashRedirect: true,
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/", destination: "/index.html" },
        { source: "/book", destination: "/book.html" },
        { source: "/links", destination: "/links.html" },
        ...STATIC_FOLDERS.map((f) => ({ source: `/${f}/`, destination: `/${f}/index.html` })),
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
