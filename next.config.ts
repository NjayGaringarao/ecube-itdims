import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep local integration checks separate from an active development server.
  distDir:
    process.env.DEVICES_TEST_BUILD === "1" ? ".next-devices-test" : ".next",
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  allowedDevOrigins: [
    "http://localhost:3000",
    "http://localhost:3001",
    "192.168.137.1",
  ],
};

export default nextConfig;
