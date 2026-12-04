// The catalog sources this app knows, chosen by name. `CATALOG_PROVIDER`
// selects one on the server (see server.ts):
//   demo  (default) the fictional demo catalog in this repository
//   empty a catalog with nothing in it, for checking empty states
//   api   Feectory's private Data API (needs CATALOG_API_URL and CATALOG_API_KEY)

import { createApiCatalogProvider } from "./api";
import { demoCatalogProvider } from "./demo";
import { EMPTY_CATALOG, type CatalogProvider } from "./types";

const emptyCatalogProvider: CatalogProvider = {
  name: "empty",
  getCatalog: async () => EMPTY_CATALOG,
};

/** The environment variables providers read. */
export interface CatalogEnv {
  CATALOG_PROVIDER?: string;
  CATALOG_API_URL?: string;
  CATALOG_API_KEY?: string;
}

const PROVIDERS: Record<string, (env: CatalogEnv) => CatalogProvider> = {
  demo: () => demoCatalogProvider,
  empty: () => emptyCatalogProvider,
  api: (env) => {
    if (!env.CATALOG_API_URL || !env.CATALOG_API_KEY) {
      throw new Error("CATALOG_PROVIDER=api needs CATALOG_API_URL and CATALOG_API_KEY");
    }
    return createApiCatalogProvider({ baseUrl: env.CATALOG_API_URL, apiKey: env.CATALOG_API_KEY });
  },
};

export const DEFAULT_CATALOG_PROVIDER = "demo";

export function resolveCatalogProvider(env: CatalogEnv = {}): CatalogProvider {
  const key = env.CATALOG_PROVIDER?.trim() || DEFAULT_CATALOG_PROVIDER;
  const create = PROVIDERS[key];
  if (!create) {
    throw new Error(`Unknown CATALOG_PROVIDER "${key}". Use one of: ${Object.keys(PROVIDERS).join(", ")}.`);
  }
  return create(env);
}
