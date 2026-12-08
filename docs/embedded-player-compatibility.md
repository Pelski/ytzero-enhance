# Embedded player compatibility audit

Issue tracker status reviewed on July 25, 2026. All public issues in the YT Zero repository were reviewed; the table below lists those related to differences between the external iframe and the local player or those that directly affect the extension.

| Issue | Iframe limitation compared with the local player | Handling in YT Zero Enhance |
|---|---|---|
| [#68](https://github.com/Pelski/ytzero/issues/68) | No `,` / `.` frame stepping | Added; paused stepping uses exactly `1 / playback.frameStepFps` from the active profile context. |
| [#67](https://github.com/Pelski/ytzero/issues/67) | No raw iframe frame capture | Added rendered-frame capture using `captureVisibleTab` and cropping. Raw source resolution remains available only from the local `<video>`. |
| [#52](https://github.com/Pelski/ytzero/issues/52) | Cursor remains visible in iframe fullscreen | The extension hides its control bar and cursor together after 2.6 seconds without real pointer movement during playback, in fullscreen as well, and immediately when the pointer leaves the frame. See “Idle controls and cursor” below. |
| [#51](https://github.com/Pelski/ytzero/issues/51) | Keyboard input leaves native controls visible | Custom controls use an independent timer; the native control bar can remain hidden. |
| [#37](https://github.com/Pelski/ytzero/issues/37) | PiP is unavailable from the iframe context menu | A direct `requestPictureInPicture` button is provided when the browser and OS permit it. |
| [#27](https://github.com/Pelski/ytzero/issues/27) | The parent application cannot style a cross-origin player | A content script runs inside the iframe and adds the YT Zero skin and control bar. |
| [#25](https://github.com/Pelski/ytzero/issues/25) | Shortcuts do not work before the iframe receives focus | Shortcuts are registered inside the frame as soon as the `<video>` element is detected. |
| [#61](https://github.com/Pelski/ytzero/issues/61), [#55](https://github.com/Pelski/ytzero/issues/55) | The application's up-next overlay is hidden by native player fullscreen | From bridge revision 2 (`bridge.revision` in the YT Zero configuration) YT Zero exits fullscreen itself when a video ends without advancing and keeps it when it loads the next video into the same iframe. For older YT Zero versions (revision 1 or missing) the extension still asks the parent page to exit fullscreen after `ended`. The extension publishes its revision as `data-ytzero-enhance-bridge-revision` on `<html>`; below 2, YT Zero uses a fresh iframe per video. |
| [#38](https://github.com/Pelski/ytzero/issues/38) | LibreWolf removes the referrer and the service rejects the embed | Not fixed at the expense of global privacy. Allow the referrer in LibreWolf or use the local player. |
| [#22](https://github.com/Pelski/ytzero/issues/22) | “Sign in to confirm you're not a bot” | Outside the extension's scope; possible workarounds include changing IP/VPN, using an authenticated source-site session, or using yt-dlp/local playback. |
| [#64](https://github.com/Pelski/ytzero/issues/64) | Background playback on Android | Best effort through YT Zero's existing Media Session. The extension cannot bypass OS suspension of an iframe. |
| [#23](https://github.com/Pelski/ytzero/issues/23) | Automatic fullscreen on iOS/Safari | Platform limitation; the extension does not create user activation or bypass Apple policy. |
| [#8](https://github.com/Pelski/ytzero/issues/8) | Playback speed is reset by the player | The bridge supplies the effective profile or per-channel speed, and the extension restores it after a player reset. |
| [#60](https://github.com/Pelski/ytzero/issues/60), [#41](https://github.com/Pelski/ytzero/issues/41) | Local/shareable links | Redirects turn private clicks into `/watch/:id`; they do not create public anonymous share tokens, which require a secure server-side feature. |
| [#15](https://github.com/Pelski/ytzero/issues/15) | Browser tab titles are difficult to distinguish | Fixed in YT Zero; the extension uses the title and channel only when naming a captured frame. |

## Local-player features intentionally not emulated by the extension

- direct image export at `videoWidth × videoHeight`;
- local WebVTT subtitles; the extension uses native tracks from the external player, while providing a local-player-style language menu and synchronized size, color, and background settings;
- chapter descriptions in a separate panel; the extension shows chapter ticks and SponsorBlock segments on the timeline;
- guaranteed programmatic stream-quality control; the extension supplies `vq` and retries the highest level within the profile limit through the internal player, but the platform retains its adaptive algorithm and may change this mechanism;
- offline playback and seeking within a local file;
- full Media Session and background-playback control;
- removal of advertisements, end screens, and links imposed by the platform.

When control replacement is active, `controls=0` and `disablekb=1` are only additional URL hints; the extension does not depend on the player honoring them. CSS running inside the iframe hides direct `.html5-video-player` layers except the video container, captions, loading indicator, and advertisement labels and controls. Separate, control-specific selectors cover both classic UI portals and newer variants (`ytwPlayer…Control…`, `player-controls-*`, title/share/unmute elements, settings menus, and fullscreen recommendations), including elements mounted inside a preserved media wrapper or outside the usual player layer tree. The content script continuously restores its presentation classes during player updates and validated context changes; broad partial-class rules that could also match media, captions, loading, or advertisement hosts are intentionally avoided.

The player stylesheet is not a static manifest injection. Before inserting it or creating custom controls, the background validates the exact embedded frame and confirms that its parent tab matches an enabled paired instance. Ordinary embeds on unrelated sites remain untouched.

Firefox grants the temporary `activeTab` capability required by `captureVisibleTab` only to browser-recognized extension actions. Therefore the in-player `S` key shows a localized hint in Firefox instead of attempting a capture that the browser will reject. Frame capture uses the registered extension command: `Alt+Shift+S` on Windows/Linux and physical `Control+Shift+S` on macOS. Other browsers retain the direct `S` shortcut.

### Content-specific control modes

YT Zero supplies the semantic presentation through validated `context.video.contentType`. The extension applies `default`, `short`, and `livestream` changes in place. Older application builds fall back to the `/shorts` route and native active-broadcast detection; aspect ratio is never used to classify content.

The replacement UI has three presentations:

- **standard** keeps the complete timeline, volume slider, elapsed/duration label, captions, quality, PiP and fullscreen;
- **live** uses the current seekable DVR window instead of the non-finite media duration, clamps its end to buffered or already observed playable media so the timeline cannot seek into a manifest's unavailable future edge, shows a live-edge action with the current delay, keeps playback at 1× and disables frame stepping and hold-for-2×;
- **shorts** uses compact circular controls and a thinner timeline for a vertical viewport, while hiding the expanded volume slider, time label and PiP button. Controls start hidden and are revealed only by pointer movement or a click/tap, never by autoplay, pause, initialization, or a context change while scrolling. Configured bindings win; an otherwise unassigned physical Up/Down chord is forwarded to YT Zero's previous/next short-form navigation.

On touch input, a double tap on the left or right half seeks backward or forward by the active profile's configured interval. The synthetic click and double-click events emitted by mobile Chromium are consumed so the gesture cannot toggle playback or exit fullscreen. A mouse double-click continues to toggle fullscreen.

Shorts mode is derived from the authenticated paired page's `/shorts` route. Live mode is verified inside the exact embedded frame through a narrow `MAIN`-world player-state probe, with media duration and the native live class retained as fallbacks. No additional permission is required.

## Bidirectional player bridge

Communication uses two DOM events on the paired instance's top-level `document`. The `detail` value is always a JSON string because the application and extension content script run in isolated JavaScript worlds.

- iframe → application: `ytzero:enhance:player-event`;
- application → iframe: `ytzero:enhance:player-command`.

Player events share this envelope:

```json
{
  "version": 1,
  "videoId": "dQw4w9WgXcQ",
  "type": "state",
  "timestamp": 1785012300000,
  "payload": {}
}
```

Supported event types:

- `ready` — the player is ready; `payload.state` contains the initial snapshot;
- `state` — a snapshot after play/pause, volume, speed, fullscreen/PiP, or a command, and at most once per second during playback;
- `shortcut` — a handled shortcut with its `key`, physical `code`, camelCase logical `action`, `repeat` state, and exact modifiers; speed-step actions also include the applied numeric `value`;
- `captions-toggle-request` — retained for compatibility with older extension builds;
- `ended` — playback ended;
- `command-result` — a command result correlated by `payload.requestId`.

The `state` snapshot contains `paused`, `ended`, `currentTime`, `duration`, `volume`, `muted`, `playbackRate`, `captionSize`, `captionsEnabled`, `fullscreen`, and `pictureInPicture`.

Application command:

```json
{
  "version": 1,
  "requestId": "unique-request-id",
  "videoId": "dQw4w9WgXcQ",
  "command": "seek-by",
  "payload": { "seconds": 15 }
}
```

Supported commands:

| Command | Payload |
|---|---|
| `play`, `pause`, `toggle-play` | `{}` |
| `seek-by`, `seek-to` | `{ "seconds": number }` |
| `set-volume` | `{ "volume": 0..1 }` |
| `set-muted`, `set-captions` | `{ "enabled": boolean }` |
| `toggle-muted`, `toggle-captions` | `{}` |
| `set-playback-rate` | `{ "rate": 0.25..4 }` |
| `set-caption-size` | `{ "pixels": 12..48 }` |
| `capture-frame` | `{}` |
| `toggle-fullscreen`, `enter-fullscreen`, `exit-fullscreen` | `{}` |
| `toggle-picture-in-picture` | `{}` |
| `request-state` | `{}` |

The configured `toggleCaptions` action and the CC menu operate the embedded player directly, then publish current state. The menu's switch enables or disables captions, and the language list comes from `player.captions.availableLanguages`. At runtime, the extension waits for the player's caption module, selects an exact native track when available, or intersects the requested language with `translationLanguages` and translates a translatable base track. Known player aliases such as `he`/`iw` are normalized. Caption operations are serialized, the profile default is applied once, and later context refreshes do not overwrite a user choice in the current player.

The quality button lists the levels the embedded player currently offers, using the player's own labels (for example `1080p60`) and falling back to plain resolutions. The level the profile's preferred quality from YT Zero resolves to (the best available level at or below that ceiling, where `auto` means the best available level) is marked as the default and checked until another level is picked. Picking a level pins it in the current player and keeps it as the ceiling for later videos loaded into the same iframe; the profile default and the periodic re-apply never overwrite that choice, and picking the marked level returns to the profile default. Paid variants of a level share its row, and the regular stream's label is preferred.

## Regression scenarios

Test at least:

1. `youtube.com/embed/:id` and `youtube-nocookie.com/embed/:id` iframes on another domain;
2. an iframe created dynamically by the IFrame Player API in YT Zero;
3. normal, theatre, and fullscreen player layouts;
4. PNG, JPEG, and WebP at DPR 1 and DPR 2;
5. 16:9, portrait, and letterboxed videos;
6. two embeds on one page, capturing the active or visible player;
7. preferred quality and the quality menu (profile default, a picked level surviving the periodic re-apply and the next video in the same iframe), captions through `C`, the language menu with exact and translated tracks, caption resizing, and collapsible volume controls;
8. standard, live/DVR and shorts control modes, including live-edge seeking, disabled live frame stepping and compact vertical controls;
9. `watch` with and without playlist context, `shorts`, `live`, `youtu.be`, `/playlist?list=…`, and legacy `/show/VL…` navigation, timestamps, and an instance installed below a path prefix;
10. manual popup redirects for video, public-playlist, direct channel-ID, and handle-based channel pages;
11. disabled redirects, the `#ytNoRedirect` escape marker, and the `Alt+Shift+Y` shortcut;
12. Chrome, Edge, Brave, and Firefox, including strict tracking protection;
13. pairing root and reverse-proxy instances, DOM configuration, profile changes, and default-instance switching;
14. a screenshot request from YT Zero, synchronous `preventDefault()`, and the `saved`/`error` result.


### Surface interaction fixes (2026-10-21)

- Remove native `title` attributes from media and their containing surface, including titles restored after initialization. Preserve accessible names through `aria-label`; stop the observer when the controller is destroyed.
- Defer a surface single click while distinguishing a mouse double-click. The second click cancels the pending play/pause, so fullscreen changes without also changing transport. Custom controls and touch double taps keep their separate behavior.
- Feature-detect both fullscreen availability and API presence. Safari may expose a disabled standard API; use native video fullscreen in that case and after rejected standard requests.
- Caption operations recognize both classic and current native caption buttons, prefer an exact language before a regional sibling, and retry a failed initial default at most three times while the native tracks initialize. A user choice cancels these retries for the current video; it is re-applied once to the next video loaded into the same iframe.

Controlled Chromium checks cover mouse double-click, single-click, restored titles, accessible names and the native-fullscreen fallback contract. Native iPhone/iPad fullscreen and real upstream caption delivery still require device/service verification.

### Idle controls and cursor

- Chrome and Safari dispatch a `mousemove` with unchanged screen coordinates when the cursor is hidden or when layout changes beneath a still pointer (for example when the controls fade out or fullscreen toggles). Treating these as movement made the controls and cursor flicker back. The extension listens to `pointermove`, ignores touch pointers (taps keep their own reveal behavior) and ignores events whose screen coordinates did not change; the first sample counts only when it reports real movement.
- The controls never hide while the pointer is over the control bar or caption menu, while the progress bar or volume slider is being dragged, or while the caption menu is open. The idle timer is re-armed when that ends instead of being abandoned, so controls can no longer stay visible indefinitely after the menu closes. When the pointer leaves the frame during playback they hide immediately.
- Controls and the `ytze-idle` cursor-hiding class change together, including in fullscreen. Keyboard focus keeps controls visible only for `:focus-visible`; a mouse click that leaves a button focused no longer pins them. Paused playback keeps the controls visible, and Shorts still reveal only after pointer movement or a click/tap.

### In-place video changes (reused iframe)

YT Zero loads playlist/queue successors into the existing iframe with `loadVideoById` so fullscreen survives, which leaves the frame's URL and `<iframe src>` on the first video. The extension therefore never derives the current video from `location.href`:

- the background reads `getVideoData().video_id` from the frame's `MAIN` world (validated as a well-formed video id) when the content script reports `loadstart`, `emptied`, `durationchange`, a `<head>`/title change, or its 5-second safety check, and caches it per frame until the frame navigates or its tab closes;
- context, commands, screenshot requests, events and frame captures are routed to the frame whose current video matches, and the content script validates the same id;
- on a change the player resets per-video state (caption defaults, content type and live/shorts mode, live range tracking, playback rate and temporary boost, chapter/SponsorBlock markers, toast and caption menu), emits `ready` for the new id, and asks the page for a fresh context. A context that arrives before the change is noticed is held and applied once. A caption choice made by the user in this player carries to the next video; otherwise the profile default applies again;
- on the top page the iframe is matched by YT Zero's optional `data-ytzero-video-id` attribute (falling back to `src`), and its `src` is never rewritten after it has played another video, neither to configure nor to restore embed parameters.
