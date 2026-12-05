// Server entry point for the catalog. Importing it from a client component
// fails the build, so provider credentials can never reach the browser.

import "server-only";
import { cache } from "react";
import { resolveCatalogProvider } from "./providers";
import type { Catalog, CatalogProvider } from "./types";

export function getCatalogProvider(): CatalogProvider {
  return resolveCatalogProvider({
    CATALOG_PROVIDER: process.env.CATALOG_PROVIDER,
    CATALOG_API_URL: process.env.CATALOG_API_URL,
    CATALOG_API_KEY: process.env.CATALOG_API_KEY,
  });
}

/** The published catalog, read once per request or build. */
export const getCatalog = cache((): Promise<Catalog> => getCatalogProvider().getCatalog());
