import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  reactCompiler: true,
  agentRules: false,
  devIndicators: false,
  // A worker for every core needs more memory than Docker has left beside the cluster.
  experimental: { cpus: 2, agentUpgrade: false },
  // The browser talks to one site only; /api is passed on to the back end.
  rewrites: async () => [{ source: "/api/:path*", destination: `${process.env.API_URL ?? "http://127.0.0.1:5200"}/api/:path*` }],
  headers: async () => [
    // "/" is the front page or the report, whoever asks. No cache on the way may keep one for the other.
    { source: "/", headers: [{ key: "Cache-Control", value: "private, no-cache" }] },
    { source: "/:path*", headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }, { key: "X-Content-Type-Options", value: "nosniff" }, { key: "Referrer-Policy", value: "same-origin" }] },
  ],
  turbopack: {
    root: __dirname,
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
};

export default nextConfig;
