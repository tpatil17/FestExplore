import type { NextConfig } from "next";

const isSitesBuild = process.env.SITES_STATIC_EXPORT === "1";

const nextConfig: NextConfig = {
  ...(isSitesBuild ? { output: "export" as const } : {}),
  images: {
    unoptimized: isSitesBuild,
  },
};

export default nextConfig;
