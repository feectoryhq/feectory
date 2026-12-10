// Every MCP tool, in the order clients list them.

import { fetchItem, search } from "./chatgpt";
import { saveHookDraft, saveScriptDraft, saveSlideshowDraft } from "./drafts";
import { getItem, getSlideshow, listAppItems, listApps, searchLibrary } from "./library";
import { addProjectReferences, createProject, getProject, listProjects, updateProjectBrief } from "./projects";
import type { ToolDef } from "./types";
import { getCollection, listCollections, listSavedItems, saveItem } from "./workspace";

export const TOOLS = [
  searchLibrary,
  getItem,
  listApps,
  listAppItems,
  getSlideshow,
  listSavedItems,
  listCollections,
  getCollection,
  listProjects,
  getProject,
  saveItem,
  createProject,
  updateProjectBrief,
  addProjectReferences,
  saveHookDraft,
  saveScriptDraft,
  saveSlideshowDraft,
  // ChatGPT compatibility aliases.
  search,
  fetchItem,
] as unknown as ToolDef[];
