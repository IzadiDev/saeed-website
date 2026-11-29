import type { NextConfig } from "next";

// SITE_URL is not checked here: `next typegen` loads this file in the production-build
// phase too, and process.argv is not a reliable way to tell it from `next build`.
// The guard lives where absolute URLs are produced (src/lib/site.ts), so a build with a
// local/missing SITE_URL fails while prerendering a page instead of shipping localhost.
const nextConfig = {
  // scripts/drill-payment.mjs boots the app while a dev server is already using
  // .next, so the drill hands it a private cache directory instead.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // node:sqlite is a Node built-in; keep it out of the bundle
  serverExternalPackages: ["node:sqlite"],
  poweredByHeader: false,
  images: {
    // ProductArt asks the optimizer for a 32px backdrop (/_next/image?…&w=32&q=75).
    // Pin both lists so a future Next upgrade or config change cannot turn that
    // request into a 400 and bring the cream letterbox bands back.
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    qualities: [75],
  },
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  async headers() {
    return [{
      // Security headers for the whole shop. No Content-Security-Policy here: the app
      // has no nonce plumbing for its inline scripts, and /sw.js below already sets its
      // own policy — a second, wider CSP on the same response would fight it.
      source: "/:path*",
      headers: [
        // Only honoured over HTTPS. `preload` is deliberately left out: it would commit
        // every subdomain to HTTPS for years and is hard to undo.
        { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        // clickjacking: nobody may frame the shop (gateways open a top-level redirect)
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    }, {
      source: "/sw.js",
      headers: [
        { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
      ],
    }];
  },
} satisfies NextConfig;

export default nextConfig;
