import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  allowedDevOrigins: ["127.0.0.1"],
  // The dev "N" badge sits over bottom-left buttons at 393px and blocks Playwright clicks.
  devIndicators: false,
  serverExternalPackages: ["@prisma/adapter-pg", "pg", "@modelcontextprotocol/server"],
  turbopack: {
    root: path.join(__dirname),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
