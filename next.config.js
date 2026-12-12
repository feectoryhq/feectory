// @ts-check
const { PHASE_DEVELOPMENT_SERVER } = require("next/constants");

/** @type {import("next").NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    // Remote images allowed in next/image `src`: Google account avatars only.
    remotePatterns: [{ protocol: "https", hostname: "lh3.googleusercontent.com" }],
  },
  async rewrites() {
    return [
      // OAuth protected resource metadata for the MCP server (RFC 9728): the
      // root form, and the path-inserted form for the /mcp resource.
      { source: "/.well-known/oauth-protected-resource", destination: "/api/mcp/metadata" },
      { source: "/.well-known/oauth-protected-resource/:path*", destination: "/api/mcp/metadata" },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Don't let other sites embed Feectory in a frame (clickjacking).
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          // Don't let browsers guess content types.
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Send only the origin to other sites, never full URLs (share links carry tokens).
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Feectory uses none of these browser features.
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
        ],
      },
    ];
  },
};

// Each dev server gets its own build folder, so a production build, or a second
// `next dev` in this folder (e.g. one that moved to port 3001 because 3000 was
// taken), can't overwrite the chunks another server is serving. Sharing one
// folder caused intermittent "ChunkLoadError: Loading chunk ... failed".
// Next sets PORT to the port it actually bound before loading this config for
// the server; port 3000 keeps the original ".next-dev".
function devDistDir() {
  const port = process.env.PORT;
  return port && port !== "3000" ? `.next-dev-${port}` : ".next-dev";
}

/** @param {string} phase */
module.exports = (phase) => ({
  ...nextConfig,
  distDir: phase === PHASE_DEVELOPMENT_SERVER ? devDistDir() : ".next",
});
