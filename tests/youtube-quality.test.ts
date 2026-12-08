import { expect, test } from "bun:test";
import { PLAYBACK_QUALITY_ORDER, qualityCandidatesAtOrBelow } from "../src/contract";
import { operateYouTubeQuality, sanitizeYouTubeQualityResult } from "../src/youtube-quality";

const withPlayer = (player: unknown, run: () => void) => {
  const originalDocument = globalThis.document;
  Reflect.set(globalThis, "document", { querySelector: (selector: string) => selector === ".html5-video-player" ? player : null });
  try { run(); } finally { Reflect.set(globalThis, "document", originalDocument); }
};

test("quality operations pin the best available level at or below the request", () => {
  const pinned: string[][] = [];
  const player = {
    getAvailableQualityLevels: () => ["hd2160", "hd1080", "hd720", "auto"],
    getAvailableQualityData: () => [
      { quality: "hd1080", qualityLabel: "1080p Premium", paygatedQualityDetails: {} },
      { quality: "hd1080", qualityLabel: "1080p60" },
      { quality: "hd720", qualityLabel: "720p60", paygatedQualityDetails: {} },
    ],
    getPlaybackQuality: () => "hd720",
    setPlaybackQualityRange: (minimum: string, maximum: string) => pinned.push([minimum, maximum]),
  };
  withPlayer(player, () => {
    const result = operateYouTubeQuality(qualityCandidatesAtOrBelow("hd1440"), PLAYBACK_QUALITY_ORDER);
    expect(result).toEqual({
      ok: true,
      applied: "hd1080",
      current: "hd720",
      levels: [{ quality: "hd2160", label: "" }, { quality: "hd1080", label: "1080p60" }, { quality: "hd720", label: "720p60" }],
    });
    expect(pinned).toEqual([["hd1080", "hd1080"]]);

    expect(operateYouTubeQuality([], PLAYBACK_QUALITY_ORDER).applied).toBeNull();
    expect(pinned).toHaveLength(1);
  });
  withPlayer(null, () => expect(operateYouTubeQuality(["hd720"], PLAYBACK_QUALITY_ORDER)).toEqual({ ok: false, error: "quality-api-unavailable" }));
});

test("page-produced quality results are narrowed to known levels and plain labels", () => {
  expect(sanitizeYouTubeQualityResult({
    ok: true,
    applied: "hd9999",
    current: "hd720",
    levels: [{ quality: "hd720", label: "720p60" }, { quality: "hd720", label: "duplicate" }, { quality: "evil", label: "x" }, { quality: "large", label: "<img src=x>" }],
  }, PLAYBACK_QUALITY_ORDER)).toEqual({ ok: true, applied: null, current: "hd720", levels: [{ quality: "hd720", label: "720p60" }, { quality: "large", label: "" }] });
  expect(sanitizeYouTubeQualityResult(undefined, PLAYBACK_QUALITY_ORDER)).toEqual({ ok: false, error: "quality-api-unavailable" });
});
