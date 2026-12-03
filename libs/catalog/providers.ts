// The catalog sources this app knows, chosen by name. `CATALOG_PROVIDER`
// selects one on the server (see server.ts):
//   demo  (default) the fictional demo catalog in this repository
//   empty a catalog with nothing in it, for checking empty states
// Feectory's private Data API is added here as another provider.

import { demoCatalogProvider } from "./demo";
import { EMPTY_CATALOG, type CatalogProvider } from "./types";

const emptyCatalogProvider: CatalogProvider = {
  name: "empty",
  getCatalog: async () => EMPTY_CATALOG,
};

const PROVIDERS: Record<string, CatalogProvider> = {
  demo: demoCatalogProvider,
  empty: emptyCatalogProvider,
};

export const DEFAULT_CATALOG_PROVIDER = "demo";

export function resolveCatalogProvider(name: string | undefined): CatalogProvider {
  const key = name?.trim() || DEFAULT_CATALOG_PROVIDER;
  const provider = PROVIDERS[key];
  if (!provider) {
    throw new Error(`Unknown CATALOG_PROVIDER "${key}". Use one of: ${Object.keys(PROVIDERS).join(", ")}.`);
  }
  return provider;
}
