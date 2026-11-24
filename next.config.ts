import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PGlite is only used for local development when DATABASE_URL is not set.
  serverExternalPackages: ["@electric-sql/pglite"],
  poweredByHeader: false,
};

export default nextConfig;
