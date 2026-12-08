const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

/** The only attribute the embedding page may use to say which video an iframe currently plays. */
export const EMBED_VIDEO_ID_ATTRIBUTE = "data-ytzero-video-id";

/** Accept only a well-formed video id; anything else from a page or probe is untrusted. */
export function validVideoId(value: unknown): string | null {
  return typeof value === "string" && VIDEO_ID.test(value) ? value : null;
}

/**
 * Runs in the embedded player's MAIN world. Keep this function self-contained:
 * browser.scripting.executeScript serializes it without module scope.
 */
export function probeYouTubeVideoId(): string | null {
  const player = document.querySelector(".html5-video-player") as (Element & { getVideoData?: () => { video_id?: unknown } | undefined }) | null;
  let id: unknown = null;
  try { id = player?.getVideoData?.()?.video_id; } catch {}
  return typeof id === "string" && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

/** The id the player currently reports when it differs from the tracked one; null when nothing changed or the report is malformed. */
export function observedVideoIdChange(current: string, observed: unknown): string | null {
  const next = validVideoId(observed);
  return next && next !== current ? next : null;
}

/**
 * The video an embedding page currently has in an iframe. YT Zero loads later
 * videos into the same iframe, so the `src` attribute keeps the first id and
 * the optional marker attribute carries the current one.
 */
export function embeddedFrameVideoId(marker: string | null | undefined, srcVideoId: string | null): string | null {
  return validVideoId(marker) ?? srcVideoId;
}

/** Whether a frame plays `videoId`, preferring the probed current id over the id its URL was loaded with. */
export function frameCarriesVideo(urlVideoId: string | null, probedVideoId: string | null, videoId: string): boolean {
  return probedVideoId ? probedVideoId === videoId : urlVideoId === videoId;
}

/** Keeps the latest value addressed to a video the player has not reported yet, so an early message is not lost. */
export class PendingForVideo<T> {
  private pending: { videoId: string; value: T } | null = null;

  /** True when `value` is for the current video and should be applied now; otherwise it is held. */
  offer(videoId: string, currentVideoId: string, value: T): boolean {
    if (videoId === currentVideoId) {
      this.pending = null;
      return true;
    }
    this.pending = { videoId, value };
    return false;
  }

  take(currentVideoId: string): T | null {
    const entry = this.pending;
    this.pending = null;
    return entry?.videoId === currentVideoId ? entry.value : null;
  }

  clear() { this.pending = null; }
}

export interface CaptionSelection { enabled: boolean; language: string }

/**
 * Captions to apply once to a newly loaded video. A user's own choice in this
 * player carries over to later videos (their track lists differ, so it must be
 * re-applied); otherwise the profile default applies again.
 */
export function captionSelectionForVideo(
  userChoice: CaptionSelection | null,
  defaults: { enabledByDefault: boolean; language: string },
  fallbackLanguage: string,
): CaptionSelection {
  return userChoice ?? { enabled: defaults.enabledByDefault, language: defaults.language || fallbackLanguage };
}
