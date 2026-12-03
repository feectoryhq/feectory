// Shared domain types for the workspace dashboard.

export type Platform = "TikTok" | "Instagram" | "Meta" | "YouTube";
export type ItemKind = "Ad" | "Organic";
export type ProjectStatus = "Idea" | "In progress" | "Published";
export type ReferenceUse = "Opener" | "Tone" | "Structure" | "Pacing" | "Format" | "CTA" | "Visuals";

export interface TrackedApp {
  slug: string;
  name: string;
  initial: string;
  color: string;
  category: string;
  group: string;
  blurb: string;
  counts: { ads: number; organic: number; slideshows: number };
  following: boolean;
  thumbs: string[];
}

// An ad or organic post in the library.
export interface LibraryItem {
  id: string;
  /** Null for links pasted with "Add link" that don't belong to a known app yet. */
  appSlug: string | null;
  app: string;
  initial: string;
  appColor: string;
  kind: ItemKind;
  bg: string;
  /** "Link" marks a pasted URL whose platform wasn't recognised. */
  platform: Platform | "Link";
  format: string;
  duration: string;
  /** ISO date, used for sorting. */
  publishedAt: string;
  /** Display label, e.g. "Nov 24". */
  date: string;
  hook: string;
  caption: string;
  sourceUrl?: string;
  pending?: boolean;
}

export interface Collection {
  id: string;
  name: string;
  description: string;
  shared: boolean;
  shareToken: string | null;
  updatedAt: string;
  itemIds: string[];
}

/** A collection with the display fields the screens use. */
export interface CollectionView extends Collection {
  /** e.g. "Updated today". */
  updated: string;
}

export interface TargetApp {
  name: string;
  initial: string;
  color: string;
  /** True for the stand-in shown when a project has no target app. */
  placeholder?: boolean;
}

export interface ProjectBrief {
  goal: string;
  audience: string;
  hookAngle: string;
  cta: string;
  deliverables: string;
}

export type BriefFieldKey = Exclude<keyof ProjectBrief, "deliverables">;

export interface Project {
  id: string;
  name: string;
  status: ProjectStatus;
  format?: string;
  targetApp: TargetApp | null;
  brief: Partial<ProjectBrief>;
  refIds: string[];
  /** Label per reference id; "" once a label has been cleared. */
  refUses: Record<string, ReferenceUse | "">;
  hookIds: string[];
  slideshowIds: string[];
  updatedAt: string;
}

/** A project with the display fields the screens use. */
export interface ProjectView extends Omit<Project, "targetApp"> {
  targetApp: TargetApp;
  /** "Today", "Yesterday" or "Nov 21". */
  updated: string;
  /** Initial of the owner's name. */
  owner: string;
}

export type ProjectPatch = Partial<Omit<Project, "id" | "updatedAt">>;

export interface NewProjectFields {
  name?: string;
  status?: ProjectStatus;
  targetApp?: TargetApp | null;
  refIds?: string[];
  /** Any other project fields to start with. */
  extra?: ProjectPatch;
}

export interface NewCollectionOptions {
  itemId?: string;
  shared?: boolean;
  description?: string;
}

export interface CollectionPatch {
  name?: string;
  description?: string;
  shared?: boolean;
}

export interface Hook {
  id: string;
  character: string;
  /** "Tone · LANG", e.g. "Calm · EN". */
  voice: string;
  bg: string;
  secs: number;
  line: string;
  tags: string[];
  mood: string;
  initial: string;
  duration: string;
  tone: string;
  language: string;
}

export interface WorkspaceUser {
  id: string;
  email?: string;
  user_metadata: { full_name?: string; name?: string; avatar_url?: string };
}

export interface Workspace {
  user: WorkspaceUser | null;
  hydrated: boolean;
  items: LibraryItem[];
  itemById: Record<string, LibraryItem>;
  getItem: (id: string) => LibraryItem | null;
  isSaved: (id: string) => boolean;
  toggleSaved: (itemId: string) => void;
  collections: CollectionView[];
  getCollection: (id: string) => CollectionView | null;
  setInCollection: (collectionId: string, itemId: string, inside: boolean) => void;
  createCollection: (name: string, options?: NewCollectionOptions) => string;
  updateCollection: (id: string, patch: CollectionPatch) => void;
  deleteCollection: (id: string) => void;
  projects: ProjectView[];
  getProject: (id: string) => ProjectView | null;
  createProject: (fields: NewProjectFields) => string;
  updateProject: (id: string, patch: ProjectPatch) => void;
  deleteProject: (id: string) => void;
  isFollowing: (slug: string) => boolean;
  toggleFollow: (slug: string) => void;
  addLink: (url: string) => string;
}
