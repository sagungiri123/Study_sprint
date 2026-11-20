import type { NextConfig } from "next";
import path from "node:path";
const apiOrigin = (
  process.env.API_PROXY_ORIGIN || "http://127.0.0.1:4000"
).replace(/\/$/, "");
const config: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  transpilePackages: ["@studysprint/shared"],
  outputFileTracingRoot: path.resolve(process.cwd(), "../.."),
  experimental: { proxyClientMaxBodySize: "22mb" },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiOrigin}/api/:path*` }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none';" },
        ],
      },
    ];
  },
};
export default config;
