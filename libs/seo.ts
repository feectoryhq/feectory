import type { Metadata } from "next";
import config from "@/config";

// The site's public base URL. Set SITE_URL when running Feectory on another domain.
const siteUrl = (
  process.env.SITE_URL ||
  (process.env.NODE_ENV === "development" ? "http://localhost:3000" : `https://${config.domainName}`)
).replace(/\/+$/, "");

export interface SEOTagsOptions {
  title?: string;
  description?: string;
  keywords?: string[];
  openGraph?: {
    title?: string;
    description?: string;
    url?: string;
  };
  // Relative path; metadataBase turns it into a full canonical URL.
  canonicalUrlRelative?: string;
  // Any other metadata, merged last so it can override the defaults.
  extraTags?: Metadata;
}

// Default metadata for every page (applied in app/layout.tsx). Pages can
// override fields and should set their own canonical URL, e.g.
// export const metadata = getSEOTags({ canonicalUrlRelative: "/" });
export const getSEOTags = ({
  title,
  description,
  keywords,
  openGraph,
  canonicalUrlRelative,
  extraTags,
}: SEOTagsOptions = {}): Metadata => {
  return {
    title: title || config.appName,
    description: description || config.appDescription,
    keywords: keywords || [config.appName],
    applicationName: config.appName,
    // Base URL for fields that need a fully qualified URL (og:image, canonical).
    metadataBase: new URL(`${siteUrl}/`),

    // The share image comes from app/opengraph-image.png (Next adds it automatically).
    openGraph: {
      title: openGraph?.title || config.appName,
      description: openGraph?.description || config.appDescription,
      url: openGraph?.url || `${siteUrl}/`,
      siteName: openGraph?.title || config.appName,
      locale: "en_US",
      type: "website",
    },

    twitter: {
      title: openGraph?.title || config.appName,
      description: openGraph?.description || config.appDescription,
      card: "summary_large_image",
      creator: "@cesaralvarezll",
    },

    ...(canonicalUrlRelative && {
      alternates: { canonical: canonicalUrlRelative },
    }),

    ...extraTags,
  };
};
