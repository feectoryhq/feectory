// Tool-level errors: returned to the model as `isError: true` results so it
// can explain them or fix its call. Transport and auth failures are HTTP
// responses instead (libs/mcp/http.ts).

import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";

export type ToolErrorCode =
  | "not_found"
  | "invalid_input"
  | "invalid_cursor"
  | "rate_limited"
  | "limit_reached"
  | "catalog_unavailable"
  | "save_failed"
  | "unavailable";

export class ToolError extends Error {
  constructor(
    readonly code: ToolErrorCode,
    message: string,
    readonly data: Record<string, unknown> = {}
  ) {
    super(message);
    this.name = "ToolError";
  }
}

export function toolErrorResult(code: ToolErrorCode, message: string, data: Record<string, unknown> = {}): CallToolResult {
  return {
    content: [{ type: "text", text: message }],
    structuredContent: { error: code, message, ...data },
    isError: true,
  };
}

/** Turns anything a handler throws into a tool result; unexpected errors are logged, not shown. */
export function errorToResult(error: unknown, tool: string): CallToolResult {
  if (error instanceof ToolError) return toolErrorResult(error.code, error.message, error.data);
  console.error(`MCP tool ${tool} failed`, error instanceof Error ? error.message : error);
  return toolErrorResult("unavailable", "Something went wrong on Feectory's side. Nothing was changed; try again in a minute.");
}

export const notFound = (what: string) => new ToolError("not_found", `No ${what} with that ID.`);

/** "in 5 h", "in 12 min": for reset times. */
export function inHuman(resetsAt: Date, now: Date = new Date()): string {
  const minutes = Math.max(1, Math.round((resetsAt.getTime() - now.getTime()) / 60_000));
  return minutes >= 90 ? `in ${Math.round(minutes / 60)} h` : `in ${minutes} min`;
}
