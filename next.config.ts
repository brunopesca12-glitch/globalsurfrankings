import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["ffmpeg-static"],
  outputFileTracingIncludes: {
    "/enter": ["./node_modules/ffmpeg-static/ffmpeg"],
  },
  async headers() {
    const guardian = [
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
      { key: "Referrer-Policy", value: "no-referrer" },
    ];
    return [
      { source: "/guardian/:path*", headers: guardian },
      { source: "/pt/guardian/:path*", headers: guardian },
    ];
  },
  experimental: {
    globalNotFound: true,
    serverActions: {
      bodySizeLimit: "64mb",
    },
  },
};

export default nextConfig;
