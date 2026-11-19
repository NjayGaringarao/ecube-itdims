import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Only the URL and publishable key are browser configuration, including legacy aliases.
  env: {
    NEXT_PUBLIC_SUPABASE_URL:
      process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_PROJECT_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.SUPABASE_PUBLISHABLE_KEY,
  },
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
    "10.42.0.1",
    "192.168.1.125"
  ],
};

export default nextConfig;
