import { expect, test } from "bun:test";
import { captionSelectionForVideo, embeddedFrameVideoId, frameCarriesVideo, observedVideoIdChange, PendingForVideo, probeYouTubeVideoId, validVideoId } from "../src/player-video";

test("only well-formed video ids are trusted", () => {
  expect(validVideoId("dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
  for (const value of ["", "short", "dQw4w9WgXcQ!", "dQw4w9WgXcQ0", "../../etc/pa", null, undefined, 42, {}]) expect(validVideoId(value)).toBeNull();
});

test("an in-place video change is reported once, and never from a malformed or unchanged id", () => {
  expect(observedVideoIdChange("aaaaaaaaaaa", "bbbbbbbbbbb")).toBe("bbbbbbbbbbb");
  expect(observedVideoIdChange("aaaaaaaaaaa", "aaaaaaaaaaa")).toBeNull();
  expect(observedVideoIdChange("aaaaaaaaaaa", "bad id")).toBeNull();
  expect(observedVideoIdChange("aaaaaaaaaaa", undefined)).toBeNull();
});

test("the iframe marker names the current video; src only names the first", () => {
  expect(embeddedFrameVideoId("bbbbbbbbbbb", "aaaaaaaaaaa")).toBe("bbbbbbbbbbb");
  expect(embeddedFrameVideoId(null, "aaaaaaaaaaa")).toBe("aaaaaaaaaaa");
  expect(embeddedFrameVideoId("not valid", "aaaaaaaaaaa")).toBe("aaaaaaaaaaa");
  expect(embeddedFrameVideoId(null, null)).toBeNull();
});

test("a probed id outranks the URL id when deciding which frame plays a video", () => {
  expect(frameCarriesVideo("aaaaaaaaaaa", "bbbbbbbbbbb", "bbbbbbbbbbb")).toBe(true);
  expect(frameCarriesVideo("aaaaaaaaaaa", "bbbbbbbbbbb", "aaaaaaaaaaa")).toBe(false);
  expect(frameCarriesVideo("aaaaaaaaaaa", null, "aaaaaaaaaaa")).toBe(true);
  expect(frameCarriesVideo("aaaaaaaaaaa", null, "bbbbbbbbbbb")).toBe(false);
});

test("a context that arrives before the player reports its video is held, then applied once", () => {
  const pending = new PendingForVideo<string>();
  expect(pending.offer("bbbbbbbbbbb", "aaaaaaaaaaa", "ctx-b")).toBe(false);
  expect(pending.take("bbbbbbbbbbb")).toBe("ctx-b");
  expect(pending.take("bbbbbbbbbbb")).toBeNull();

  // A stale hold for another video is discarded, and a current-video offer clears older holds.
  expect(pending.offer("ccccccccccc", "aaaaaaaaaaa", "ctx-c")).toBe(false);
  expect(pending.take("bbbbbbbbbbb")).toBeNull();
  expect(pending.offer("ddddddddddd", "aaaaaaaaaaa", "ctx-d")).toBe(false);
  expect(pending.offer("aaaaaaaaaaa", "aaaaaaaaaaa", "ctx-a")).toBe(true);
  expect(pending.take("ddddddddddd")).toBeNull();
});

test("a user's caption choice carries to the next video, otherwise the profile default applies again", () => {
  const defaults = { enabledByDefault: true, language: "pl" };
  expect(captionSelectionForVideo(null, defaults, "en")).toEqual({ enabled: true, language: "pl" });
  expect(captionSelectionForVideo(null, { enabledByDefault: false, language: "" }, "en")).toEqual({ enabled: false, language: "en" });
  expect(captionSelectionForVideo({ enabled: false, language: "de" }, defaults, "en")).toEqual({ enabled: false, language: "de" });
});

test("the MAIN-world probe returns only a valid current video id", () => {
  const originalDocument = globalThis.document;
  const withPlayer = (player: unknown) => {
    (globalThis as any).document = { querySelector: (selector: string) => selector === ".html5-video-player" ? player : null };
  };
  try {
    withPlayer({ getVideoData: () => ({ video_id: "bbbbbbbbbbb" }) });
    expect(probeYouTubeVideoId()).toBe("bbbbbbbbbbb");
    withPlayer({ getVideoData: () => ({ video_id: "<script>" }) });
    expect(probeYouTubeVideoId()).toBeNull();
    withPlayer({ getVideoData: () => { throw new Error("player not ready"); } });
    expect(probeYouTubeVideoId()).toBeNull();
    withPlayer(null);
    expect(probeYouTubeVideoId()).toBeNull();
  } finally {
    (globalThis as any).document = originalDocument;
  }
});
