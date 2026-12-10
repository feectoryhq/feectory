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

/** A media file the catalog can serve for an item. "video" is the playable file. */
export type MediaVariant = "video" | "thumb" | "poster";

/** Where an item's media comes from: a file Feectory hosts, or the platform's own player. */
export type ItemMedia =
  | {
      type: "hosted";
      /** The variants that exist for this item. */
      variants: MediaVariant[];
      width: number | null;
      height: number | null;
      durationSeconds: number | null;
    }
  | { type: "embed"; embedUrl: string };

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
  /** Who published the original, for attribution. */
  advertiser?: string;
  /** Absent for demo items and links added in the browser: the card shows its colour instead. */
  media?: ItemMedia;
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
  /** Drafts saved to the project (by an assistant through MCP). */
  draftCount?: number;
}

/** A project with the display fields the screens use. */
export interface ProjectView extends Omit<Project, "targetApp"> {
  targetApp: TargetApp;
  /** "Today", "Yesterday" or "Nov 21". */
  updated: string;
  /** Initial of the owner's name. */
  owner: string;
}

export type ProjectPatch = Partial<Omit<Project, "id" | "updatedAt" | "draftCount">>;

/**
 * Project fields saved with a plain update (last writer wins). The brief and
 * the reference lists change through field-level calls instead, so an edit
 * here never writes back a stale copy of what an assistant saved.
 */
export type ProjectScalarPatch = Partial<Pick<Project, "name" | "status" | "format" | "targetApp">>;

/** A project's list of attached IDs. */
export type ProjectListField = "refIds" | "hookIds" | "slideshowIds";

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

/** A labelled stretch of a video or carousel, in seconds. `short` is the compact text used on phones. */
export interface TimelineSegment {
  label: string;
  start: number;
  end: number;
  text: string;
  short?: string;
}

export interface TranscriptLine {
  start: number;
  end: number;
  text: string;
}

/** The curated breakdown of a library item, written by the Feectory team. */
export interface AdAnalysis {
  /** Phrase of the hook set in the accent font; "" for none. */
  hookAccent: string;
  specs: string;
  why: { summary: string; points: string[] };
  segments: TimelineSegment[];
  transcript: TranscriptLine[];
  note: string;
}

/** An item's breakdown plus the length details the Ad page needs. */
export interface AdDetail extends AdAnalysis {
  /** Total length in seconds. */
  duration: number;
  /** Slide count for carousels, null for videos. */
  slides: number | null;
}

export interface PlatformCount {
  name: string;
  count: number;
}

/** Curated notes about an app: what it is, where it ships and the patterns in its content. */
export interface AppNotes {
  kind?: string;
  stores?: string[];
  patterns?: string[];
  /** Posts per platform, when known; otherwise derived from the app's items. */
  platforms?: PlatformCount[];
}

/** App notes with every gap filled, as the App and Ad pages show them. */
export interface AppProfile {
  kind: string;
  stores: string[];
  patterns: string[];
  platforms: PlatformCount[];
}

export type SlideshowPlatform = "TikTok" | "Instagram";

export interface Slide {
  text: string;
  role: string;
  note: string;
  bg: string;
}

/** An annotated photo carousel. */
export interface Slideshow {
  id: string;
  title: string;
  appSlug: string;
  app: string;
  initial: string;
  /** The matching Library item, when there is one. */
  itemId?: string;
  handle: string;
  platform: SlideshowPlatform;
  /** Cover colour, and the two cards fanned behind it. */
  c1: string;
  c2: string;
  c3: string;
  /** Background of the last slide (defaults to c1). */
  end?: string;
  count: number;
  slides: Slide[];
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
  updateProject: (id: string, patch: ProjectScalarPatch) => void;
  /** Saves one brief field; detects edits made elsewhere since the brief loaded. */
  saveBriefField: (id: string, key: keyof ProjectBrief, text: string) => void;
  /** Adds IDs to one of a project's lists (start or end); IDs already there stay put. */
  addToProject: (id: string, field: ProjectListField, ids: string[], options?: { prepend?: boolean; use?: ReferenceUse }) => void;
  removeFromProject: (id: string, field: ProjectListField, ids: string[]) => void;
  setReferenceUse: (id: string, itemId: string, use: ReferenceUse | "") => void;
  deleteProject: (id: string) => void;
  isFollowing: (slug: string) => boolean;
  toggleFollow: (slug: string) => void;
  addLink: (url: string) => string;
}
