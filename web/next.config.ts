import type { NextConfig } from "next";

// SITE_URL is not checked here: `next typegen` loads this file in the production-build
// phase too, and process.argv is not a reliable way to tell it from `next build`.
// The guard lives where absolute URLs are produced (src/lib/site.ts), so a build with a
// local/missing SITE_URL fails while prerendering a page instead of shipping localhost.
const nextConfig = {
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
