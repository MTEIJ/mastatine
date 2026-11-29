import type { NextConfig } from "next";
import path from "node:path";

const isProd = process.env.NODE_ENV === "production";

// Dev tooling (React refresh, Turbopack) needs eval, so the strict policy applies to production builds only.
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'", // Next.js emits inline bootstrap scripts; no nonce support without dynamic rendering everywhere
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://image.spreadshirtmedia.net", // merch previews are loaded by the visitor's browser
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(isProd
    ? [
        { key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY },
        { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
      ]
    : []),
];

const nextConfig: NextConfig = {
  output: "standalone",
  // Production only: the compiler makes every dev compile noticeably slower.
  reactCompiler: isProd,
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // Committee banners and finance receipts (max 10 MB, plus the entry's fields) are uploaded through server actions; the default cap is 1 MB.
  experimental: { serverActions: { bodySizeLimit: "11mb" } },
  // Extra hosts allowed to reach the dev server (e.g. a LAN/Tailscale IP), comma-separated.
  allowedDevOrigins: process.env.DEV_ALLOWED_ORIGINS?.split(",").filter(Boolean),
  outputFileTracingRoot: path.resolve(__dirname),
  async headers() {
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      // Documents open in an overlay on our own pages, so they may be framed by this site (and only by it). The strict
      // page policy is replaced here: a PDF has no scripts of ours, and `object-src 'none'` would block the PDF viewer.
      {
        source: "/documents/:id",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          ...(isProd ? [{ key: "Content-Security-Policy", value: "frame-ancestors 'self'" }] : []),
        ],
      },
      // The service worker must never be served stale, and may only run our own code.
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/towers", destination: "/#towers", permanent: false },
      { source: "/towers/:id", destination: "/#towers", permanent: false },
      { source: "/submit", destination: "/#towers", permanent: false },
    ];
  },
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [60, 75],
    localPatterns: [{ pathname: "/uploads/**" }, { pathname: "/klok.png" }],
    minimumCacheTTL: 31536000,
  },
};

export default nextConfig;
