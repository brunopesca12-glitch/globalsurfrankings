import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["ffmpeg-static"],
  // The envelope (lib/envelope-job.ts) renders in the functions that schedule it: upload (/enter), desk clear
  // (/admin/review) and the My Waves retry. Each needs ffmpeg and the envelope pictures and fonts (assets/envelope).
  outputFileTracingIncludes: {
    "/enter": ["./node_modules/ffmpeg-static/ffmpeg", "./assets/envelope/**/*"],
    "/pt/enter": ["./node_modules/ffmpeg-static/ffmpeg", "./assets/envelope/**/*"],
    "/my-waves": ["./node_modules/ffmpeg-static/ffmpeg", "./assets/envelope/**/*"],
    "/pt/my-waves": ["./node_modules/ffmpeg-static/ffmpeg", "./assets/envelope/**/*"],
    "/admin/review": ["./node_modules/ffmpeg-static/ffmpeg", "./assets/envelope/**/*"],
    "/api/admin/backfill-hashes": ["./node_modules/ffmpeg-static/ffmpeg"],
    "/media/showcase/pool": ["./assets/showcase/home-pool-envelope.mp4"],
    // /rules and /pt/rules read the official Constitution file at render time.
    "/rules": ["./content/legal/GSR_Constitution_S1_FINAL-CANDIDATA_2026-12-04.md"],
    "/pt/rules": ["./content/legal/GSR_Constitution_S1_FINAL-CANDIDATA_2026-12-04.md"],
    "/athlete/[slug]/card.png": ["./assets/athlete-card/fonts/**/*"],
    "/athlete/[slug]/opengraph-image": ["./assets/athlete-card/fonts/**/*"],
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
    const ptFallback = bare.flatMap((path) =>
      path === "/waves"
        ? [
            // The verdict receipt is a Portuguese page. Other /pt/waves URLs still open in English.
            { source: "/pt/waves", destination: "/waves", permanent: false },
            { source: "/pt/waves/:id", destination: "/waves/:id", permanent: false },
            { source: "/pt/waves/:id/share", destination: "/waves/:id/share", permanent: false },
            { source: "/pt/waves/:id/card", destination: "/waves/:id/card", permanent: false },
          ]
        : [
            { source: `/pt${path}`, destination: path, permanent: false },
            { source: `/pt${path}/:path*`, destination: `${path}/:path*`, permanent: false },
          ],
    );
    // Bruno 09/12 13:14 (final): the Videos page is now Waves. Old shared links keep working with a 301.
    const videosToWaves = [
      { source: "/videos", destination: "/waves", statusCode: 301 as const },
      { source: "/videos/:path*", destination: "/waves/:path*", statusCode: 301 as const },
      { source: "/pt/videos", destination: "/pt/waves", statusCode: 301 as const },
      { source: "/pt/videos/:path*", destination: "/pt/waves/:path*", statusCode: 301 as const },
    ];
    // GD-104: the leaderboard lives at /. Old /leaderboard links keep working.
    const leaderboardToRoot = [
      { source: "/leaderboard", destination: "/", statusCode: 301 as const },
      { source: "/pt/leaderboard", destination: "/pt", statusCode: 301 as const },
    ];
    // Production apex only. staging.gsr.surf, preview hosts, and localhost do not match these hosts.
    const apexHosts = ["globalsurfrankings.com", "www.globalsurfrankings.com"];
    const apexToSurf = apexHosts.flatMap((host) => [
      {
        source: "/",
        has: [{ type: "host" as const, value: host }],
        destination: "https://gsr.surf",
        statusCode: 301 as const,
      },
      {
        source: "/:path*",
        has: [{ type: "host" as const, value: host }],
        destination: "https://gsr.surf/:path*",
        statusCode: 301 as const,
      },
    ]);
    return [...videosToWaves, ...leaderboardToRoot, ...apexToSurf, ...ptFallback];
  },
  experimental: {
    globalNotFound: true,
    serverActions: {
      bodySizeLimit: "64mb",
    },
  },
};

export default nextConfig;
