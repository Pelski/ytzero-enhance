import { expect, test } from "bun:test";
import { toggleEmbeddedFullscreen } from "../src/player-surface";

function fixture(enabled: boolean, reject = false) {
  const calls: string[] = [];
  const page = { fullscreenEnabled: enabled, fullscreenElement: null as object | null,
    documentElement: { requestFullscreen: () => { calls.push("standard"); return reject ? Promise.reject(new Error("denied")) : Promise.resolve(); } },
    exitFullscreen: () => { calls.push("exit-standard"); return Promise.resolve(); },
  };
  const video = { ownerDocument: page, webkitDisplayingFullscreen: false,
    webkitEnterFullscreen() { calls.push("native"); this.webkitDisplayingFullscreen = true; },
    webkitExitFullscreen() { calls.push("exit-native"); this.webkitDisplayingFullscreen = false; },
  };
  return { page, video: video as unknown as HTMLVideoElement, calls };
}

test("Safari disabled standard fullscreen enters and exits native video synchronously", () => {
  const { video, calls } = fixture(false);
  toggleEmbeddedFullscreen(video); toggleEmbeddedFullscreen(video);
  expect(calls).toEqual(["native", "exit-native"]);
});
test("supported fullscreen uses the standard API and rejected requests fall back", async () => {
  const supported = fixture(true);
  toggleEmbeddedFullscreen(supported.video);
  expect(supported.calls).toEqual(["standard"]);
  supported.page.fullscreenElement = {};
  toggleEmbeddedFullscreen(supported.video);
  expect(supported.calls).toEqual(["standard", "exit-standard"]);
  const rejected = fixture(true, true);
  toggleEmbeddedFullscreen(rejected.video);
  await Promise.resolve();
  expect(rejected.calls).toEqual(["standard", "native"]);
});
