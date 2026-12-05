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
  async redirects() {
    // /pt/judge stays on that URL and is rewritten to the judge screen in Portuguese.
    // These paths have no Portuguese page. Middleware sets the pt cookie and redirects;
    // this list is the same fallback, and it does not include /judge.
    const bare = ["/lineup", "/videos", "/calendar", "/hashboards"];
    return bare.flatMap((path) => [
      { source: `/pt${path}`, destination: path, permanent: false },
      { source: `/pt${path}/:path*`, destination: `${path}/:path*`, permanent: false },
    ]);
  },
  experimental: {
    globalNotFound: true,
    serverActions: {
      bodySizeLimit: "64mb",
    },
  },
};

export default nextConfig;
