export interface YouTubeQualityLevel {
  quality: string;
  /** Label reported by the player, such as `1080p60`; empty when it reported none. */
  label: string;
}

export interface YouTubeQualityResult {
  ok: boolean;
  /** The level pinned by this operation; null when nothing was requested or none was available. */
  applied?: string | null;
  /** The level the player reports playing. */
  current?: string | null;
  levels?: YouTubeQualityLevel[];
  error?: string;
}

/** The subset of the upstream player API this operation feature-detects. */
interface QualityPlayer {
  getAvailableQualityLevels?: () => unknown;
  getAvailableQualityData?: () => unknown;
  getPlaybackQuality?: () => unknown;
  setPlaybackQualityRange?: (minimum: string, maximum: string) => void;
  setPlaybackQuality?: (quality: string) => void;
}

/**
 * Runs in the embedded player's MAIN world. Keep this function self-contained:
 * browser.scripting.executeScript serializes it without module scope.
 * `candidates` are preferred levels, best first; the first available one is pinned.
 * An empty list only reads the player's levels. `known` is the accepted level order.
 */
export function operateYouTubeQuality(candidates: string[], known: string[]): YouTubeQualityResult {
  const player = document.querySelector(".html5-video-player") as (Element & QualityPlayer) | null;
  if (!player || typeof player.getAvailableQualityLevels !== "function") return { ok: false, error: "quality-api-unavailable" };
  let available: unknown;
  let data: unknown;
  let current: unknown;
  try {
    available = player.getAvailableQualityLevels();
    data = player.getAvailableQualityData?.();
    current = player.getPlaybackQuality?.();
  } catch (error) { return { ok: false, error: String(error).slice(0, 200) }; }
  const levels = new Set(Array.isArray(available) ? available.filter((value): value is string => typeof value === "string" && known.includes(value)) : []);
  const labels = new Map<string, string>();
  if (Array.isArray(data)) {
    for (const entry of data) {
      const quality = entry?.quality;
      const label = entry?.qualityLabel;
      if (!levels.has(quality) || typeof label !== "string" || !label.trim()) continue;
      // Paid variants share the level of the regular stream; prefer the regular label.
      if (!labels.has(quality) || !entry.paygatedQualityDetails) labels.set(quality, label.trim());
    }
  }
  const applied = candidates.find((quality) => levels.has(quality)) ?? null;
  if (applied) {
    try {
      player.setPlaybackQualityRange?.(applied, applied);
      player.setPlaybackQuality?.(applied);
    } catch (error) { return { ok: false, error: String(error).slice(0, 200) }; }
  }
  return {
    ok: true,
    applied,
    current: typeof current === "string" && levels.has(current) ? current : null,
    levels: known.filter((quality) => levels.has(quality)).map((quality) => ({ quality, label: labels.get(quality) ?? "" })),
  };
}

const LEVEL_LABEL = /^[\p{L}\p{N} ._+-]{1,32}$/u;

/** Validates a result produced in the page-controlled MAIN world before it reaches extension UI. */
export function sanitizeYouTubeQualityResult(value: unknown, known: readonly string[]): YouTubeQualityResult {
  const result = value && typeof value === "object" ? value as Partial<Record<keyof YouTubeQualityResult, unknown>> : null;
  if (result?.ok !== true) {
    return { ok: false, error: typeof result?.error === "string" ? result.error.slice(0, 200) : "quality-api-unavailable" };
  }
  const level = (quality: unknown) => typeof quality === "string" && known.includes(quality) ? quality : null;
  const levels: YouTubeQualityLevel[] = [];
  for (const entry of Array.isArray(result.levels) ? result.levels as unknown[] : []) {
    const item = entry && typeof entry === "object" ? entry as Partial<Record<keyof YouTubeQualityLevel, unknown>> : {};
    const quality = level(item.quality);
    if (!quality || levels.some((existing) => existing.quality === quality)) continue;
    levels.push({ quality, label: typeof item.label === "string" && LEVEL_LABEL.test(item.label) ? item.label : "" });
  }
  return { ok: true, applied: level(result.applied), current: level(result.current), levels };
}
