// Every workspace URL in one place, so pages link to each other consistently.
export const routes = {
  library: "/dashboard",
  item: (id: string) => `/dashboard/library/${id}`,
  apps: "/dashboard/apps",
  app: (slug: string) => `/dashboard/apps/${slug}`,
  collections: "/dashboard/collections",
  collection: (id: string) => `/dashboard/collections/${id}`,
  projects: "/dashboard/projects",
  project: (id: string) => `/dashboard/projects/${id}`,
  hooks: "/dashboard/hooks",
  hook: (id: string) => `/dashboard/hooks/${id}`,
  slideshows: "/dashboard/slideshows",
  slideshow: (id: string) => `/dashboard/slideshows/${id}`,
  settings: "/dashboard/settings",
  settingsProfile: "/dashboard/settings/profile",
  settingsConnections: "/dashboard/settings/connections",
  // Subscribe page for signed-in users without a plan. Outside /dashboard on
  // purpose: the dashboard layout loads the whole catalog.
  billing: "/billing",
  // Public, read-only view of a shared collection.
  sharedCollection: (token: string) => `/share/${token}`,
};
