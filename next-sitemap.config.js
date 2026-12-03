// @ts-check
/** @type {import("next-sitemap").IConfig} */
module.exports = {
  siteUrl: process.env.SITE_URL || "https://feectory.com",
  generateRobotsTxt: true,
  // Private and metadata routes stay out of the sitemap.
  exclude: ["/twitter-image.*", "/opengraph-image.*", "/icon.*", "/signin", "/dashboard", "/dashboard/*"],
};
