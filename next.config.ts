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
    const bare = ["/lineup", "/waves", "/calendar", "/hashboards"];
    const ptFallback = bare.flatMap((path) => [
      { source: `/pt${path}`, destination: path, permanent: false },
      { source: `/pt${path}/:path*`, destination: `${path}/:path*`, permanent: false },
    ]);
    // Bruno 09/12 13:14 (final): the Videos page is now Waves. Old shared links keep working with a 301.
    const videosToWaves = [
      { source: "/videos", destination: "/waves", statusCode: 301 as const },
      { source: "/videos/:path*", destination: "/waves/:path*", statusCode: 301 as const },
      { source: "/pt/videos", destination: "/pt/waves", statusCode: 301 as const },
      { source: "/pt/videos/:path*", destination: "/pt/waves/:path*", statusCode: 301 as const },
    ];
    return [...videosToWaves, ...ptFallback];
  },
  experimental: {
    globalNotFound: true,
    serverActions: {
      bodySizeLimit: "64mb",
    },
  },
};

export default nextConfig;
