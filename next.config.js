// @ts-check
const { PHASE_DEVELOPMENT_SERVER } = require("next/constants");

/** @type {import("next").NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    // Remote hosts allowed in next/image `src`.
    domains: [
      // Google account avatars.
      "lh3.googleusercontent.com",
    ],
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
