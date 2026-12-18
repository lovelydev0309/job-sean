import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Load these with Node's own require instead of bundling them.
  serverExternalPackages: ["web-push"],
};

export default nextConfig;
