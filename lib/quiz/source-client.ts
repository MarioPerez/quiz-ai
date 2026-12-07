// Browser side of GET /api/source: which question source is active (design decision 6).

import type { SourceInfo } from "./types";

export type SourceResult = { ok: true; info: SourceInfo } | { ok: false };

function isSourceInfo(value: unknown): value is SourceInfo {
  if (typeof value !== "object" || value === null) return false;
  const v = value as { source?: unknown; topics?: unknown };
  if (v.source === "claude") return true;
  return (
    v.source === "local" &&
    Array.isArray(v.topics) &&
    v.topics.every((t) => typeof t === "string")
  );
}

/** Never throws: a network error, a non-200 answer or an unexpected body is { ok: false }. */
export async function fetchSource(fetchImpl: typeof fetch = fetch): Promise<SourceResult> {
  try {
    const response = await fetchImpl("/api/source", { cache: "no-store" });
    if (!response.ok) return { ok: false };
    const body: unknown = await response.json();
    return isSourceInfo(body) ? { ok: true, info: body } : { ok: false };
  } catch {
    return { ok: false };
  }
}
