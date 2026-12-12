// Pagination cursors. They are not signed: security comes from re-checking
// every cursor against the query it was made for and the tool's depth cap, so
// an edited cursor can only reach pages the caps already allow.

import { ToolError } from "./errors";

interface CursorData {
  /** Offset of the next page. */
  o: number;
  /** Hash of the query and filters the cursor belongs to. */
  q: string;
}

/** A short, stable hash of the query and filters (FNV-1a, not for security). */
export function queryKey(value: unknown): string {
  const text = JSON.stringify(value, Object.keys(value as object).sort());
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

export function encodeCursor(offset: number, key: string): string {
  return Buffer.from(JSON.stringify({ o: offset, q: key } satisfies CursorData)).toString("base64url");
}

/** The offset a cursor points at; 0 without one. Throws invalid_cursor for anything else. */
export function decodeCursor(cursor: string | undefined, key: string, depth: number): number {
  if (!cursor) return 0;
  let data: unknown;
  try {
    data = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
  } catch {
    throw invalidCursor();
  }
  if (!data || typeof data !== "object") throw invalidCursor();
  const { o, q } = data as Partial<CursorData>;
  if (typeof o !== "number" || !Number.isInteger(o) || o < 0 || o >= depth || q !== key) throw invalidCursor();
  return o;
}

function invalidCursor(): ToolError {
  return new ToolError("invalid_cursor", "That page link is no longer valid; run the search again without a cursor.");
}

export interface Page<T> {
  rows: T[];
  nextCursor: string | null;
  /** True when more results exist past the depth cap: narrow the search. */
  truncated: boolean;
}

/** One page of `all`, never reaching past `depth` results. */
export function paginate<T>(all: readonly T[], { cursor, limit, depth, key }: { cursor?: string; limit: number; depth: number; key: string }): Page<T> {
  const offset = decodeCursor(cursor, key, depth);
  const end = Math.min(offset + limit, depth, all.length);
  const rows = all.slice(offset, end);
  const more = all.length > end;
  const nextCursor = more && end < depth ? encodeCursor(end, key) : null;
  return { rows, nextCursor, truncated: more && end >= depth };
}
