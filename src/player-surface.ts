/** Preserve accessible names while preventing native tooltips from covering playback. */
export function suppressPlayerTooltips(root: HTMLElement): () => void {
  const clean = () => {
    for (const media of root.querySelectorAll<HTMLElement>("video, iframe")) {
      const title = media.getAttribute("title");
      if (title && !media.hasAttribute("aria-label")) media.setAttribute("aria-label", title);
      for (let element: HTMLElement | null = media; element && root.contains(element); element = element.parentElement) {
        if (element.hasAttribute("title")) element.removeAttribute("title");
      }
    }
  };
  clean();
  const observer = new MutationObserver(clean);
  observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ["title"] });
  return () => observer.disconnect();
}

export function toggleEmbeddedFullscreen(video: HTMLVideoElement): void {
  const page = video.ownerDocument;
  const native = video as HTMLVideoElement & { webkitDisplayingFullscreen?: boolean; webkitEnterFullscreen?: () => void; webkitExitFullscreen?: () => void };
  const enterNative = () => { try { native.webkitEnterFullscreen?.(); } catch {} };
  try {
    if (page.fullscreenElement) void page.exitFullscreen?.().catch(() => {});
    else if (native.webkitDisplayingFullscreen) native.webkitExitFullscreen?.();
    else if (page.fullscreenEnabled !== false && page.documentElement.requestFullscreen) void page.documentElement.requestFullscreen().catch(enterNative);
    else enterNative();
  } catch { enterNative(); }
}
