import type { NextConfig } from "next";

/**
 * Header keamanan global (ADR-004).
 * Content-Security-Policy TIDAK diset di sini: CSP berbasis nonce per-request
 * dibuat di `src/proxy.ts` agar inline script benar-benar terblokir di produksi
 * tanpa merusak hidrasi React.
 */
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"] },
    },
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "6mb",
    },
    // ADR-004: hindari socket loopback childProcesses (EACCES di Windows + Node v24.14.0).
    // Risiko: dapat abort proses pada versi Node yang terdampak bug teardown worker-thread.
    turbopackPluginRuntimeStrategy: "forceWorkerThreads",
  },
};

export default nextConfig;
