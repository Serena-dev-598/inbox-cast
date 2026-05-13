import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {},
  serverExternalPackages: ["sanitize-html"],
};

export default nextConfig;
