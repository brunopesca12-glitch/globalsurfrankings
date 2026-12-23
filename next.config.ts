import type { NextConfig } from "next";
import { SECURITY_HEADERS } from "./lib/security-headers";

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
    "/api/admin/re-envelope": ["./node_modules/ffmpeg-static/ffmpeg", "./assets/envelope/**/*"],
    "/media/entries/[id]/enveloped": ["./node_modules/ffmpeg-static/ffmpeg", "./assets/envelope/**/*"],
    "/media/showcase/pool": ["./assets/showcase/home-pool-envelope.mp4", "./node_modules/ffmpeg-static/ffmpeg", "./assets/envelope/**/*"],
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
      { source: "/:path*", headers: SECURITY_HEADERS },
      { source: "/guardian/:path*", headers: guardian },
      { source: "/pt/guardian/:path*", headers: guardian },
    ];
  },
  async redirects() {
    // Common auth aliases. Listed before /pt/:path* so /pt/signup lands on /sign-up, not /signup.
    const authAliases = [
      { source: "/signup", destination: "/sign-up", statusCode: 308 as const },
      { source: "/login", destination: "/sign-in", statusCode: 308 as const },
      { source: "/signin", destination: "/sign-in", statusCode: 308 as const },
      { source: "/pt/signup", destination: "/sign-up", statusCode: 308 as const },
      { source: "/pt/login", destination: "/sign-in", statusCode: 308 as const },
      { source: "/pt/signin", destination: "/sign-in", statusCode: 308 as const },
    ];
    // English-only: every /pt URL permanently opens the matching English path.
    const ptToEnglish = [
      { source: "/pt", destination: "/", statusCode: 308 as const },
      { source: "/pt/:path*", destination: "/:path*", statusCode: 308 as const },
    ];
    const rankingCanonical = [
      { source: "/rankings/best-tube", destination: "/rankings/tube", statusCode: 301 as const },
      { source: "/rankings/best-aerial", destination: "/rankings/aerial", statusCode: 301 as const },
      { source: "/rankings/biggest-paddle-in", destination: "/rankings/big-wave-paddle-in", statusCode: 301 as const },
      { source: "/rankings/best-small-wave", destination: "/rankings/small-beach-break", statusCode: 301 as const },
      { source: "/rankings/frontside", destination: "/rankings/frontside-lines", statusCode: 301 as const },
      { source: "/rankings/backside", destination: "/rankings/backside-lines", statusCode: 301 as const },
      { source: "/rankings/wave-pool", destination: "/rankings/pool-tube", statusCode: 301 as const },
      { source: "/rankings/paddle-in", destination: "/rankings/big-wave-paddle-in", statusCode: 301 as const },
      { source: "/rankings/small-wave", destination: "/rankings/small-beach-break", statusCode: 301 as const },
      { source: "/rankings/pool", destination: "/rankings/pool-tube", statusCode: 301 as const },
      { source: "/rankings/title-best-tube", destination: "/rankings/tube", statusCode: 301 as const },
      { source: "/rankings/title-best-aerial", destination: "/rankings/aerial", statusCode: 301 as const },
      { source: "/rankings/title-biggest-paddle-in", destination: "/rankings/big-wave-paddle-in", statusCode: 301 as const },
      { source: "/rankings/title-best-small-wave", destination: "/rankings/small-beach-break", statusCode: 301 as const },
      { source: "/rankings/title-wave-pool", destination: "/rankings/pool-tube", statusCode: 301 as const },
      { source: "/rankings/title-pool-ride", destination: "/rankings/pool-tube", statusCode: 301 as const },
      { source: "/rankings/title-pool", destination: "/rankings/pool-tube", statusCode: 301 as const },
      { source: "/rankings/title-tube", destination: "/rankings/tube", statusCode: 301 as const },
      { source: "/rankings/title-aerial", destination: "/rankings/aerial", statusCode: 301 as const },
      { source: "/rankings/title-frontside", destination: "/rankings/frontside-lines", statusCode: 301 as const },
      { source: "/rankings/title-backside", destination: "/rankings/backside-lines", statusCode: 301 as const },
      { source: "/rankings/the-crown", destination: "/rankings/global", statusCode: 301 as const },
      { source: "/rankings/crown", destination: "/rankings/global", statusCode: 301 as const },
    ];
    // Bruno 09/12 13:14 (final): the Videos page is now Waves. Old shared links keep working with a 301.
    const videosToWaves = [
      { source: "/videos", destination: "/waves", statusCode: 301 as const },
      { source: "/videos/:path*", destination: "/waves/:path*", statusCode: 301 as const },
      { source: "/pt/videos", destination: "/waves", statusCode: 301 as const },
      { source: "/pt/videos/:path*", destination: "/waves/:path*", statusCode: 301 as const },
    ];
    // GD-104: the leaderboard lives at /. Old /leaderboard links keep working.
    const leaderboardToRoot = [
      { source: "/leaderboard", destination: "/", statusCode: 301 as const },
      { source: "/pt/leaderboard", destination: "/", statusCode: 301 as const },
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
    return [...authAliases, ...ptToEnglish, ...rankingCanonical, ...videosToWaves, ...leaderboardToRoot, ...apexToSurf];
  },
  experimental: {
    globalNotFound: true,
    serverActions: {
      bodySizeLimit: "64mb",
    },
  },
};

export default nextConfig;
