// The demo catalog: fictional apps, items, slideshows and hooks that ship with
// the open-source app, so it runs without access to Feectory's curated data.

import type { Catalog, CatalogProvider } from "../types";
import { APP_GROUPS, APPS, ITEMS } from "./apps-and-items";
import { DEMO_APP_NOTES } from "./app-notes";
import { HOOKS } from "./hooks";
import { demoItemNotes } from "./item-notes";
import { SLIDESHOWS } from "./slideshows";

export const DEMO_CATALOG: Catalog = {
  apps: APPS,
  appGroups: APP_GROUPS,
  items: ITEMS,
  slideshows: SLIDESHOWS,
  hooks: HOOKS,
  appNotes: DEMO_APP_NOTES,
  itemNotes: demoItemNotes(ITEMS),
};

export const demoCatalogProvider: CatalogProvider = {
  name: "demo",
  getCatalog: async () => DEMO_CATALOG,
};
