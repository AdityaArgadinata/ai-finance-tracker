import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: { remotePatterns: [{ protocol: "https", hostname: "*.googleusercontent.com" }] },
  experimental: {
    optimizePackageImports: ["lucide-react", "recharts", "@floating-ui/react"],
  },
};

export default nextConfig;
