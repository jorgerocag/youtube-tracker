"use strict";

(() => {
  const extensionApi = globalThis.browser ?? globalThis.chrome;
  const MAX_GAP_MS = 5000;
  const ID_PATTERN = /^[\w-]{11}$/;
  const pending = new Map();
  let previous;
  let sending = false;
  let active = true;

  function currentVideo() {
    const [, section, pathId] = location.pathname.split("/");
    const id = section === "watch" ? new URLSearchParams(location.search).get("v") : pathId;
    if (!["watch", "shorts", "live"].includes(section) || !ID_PATTERN.test(id ?? "")) {
      return null;
    }

    const short = section === "shorts";
    const shortPlayer = short ? document.querySelector(
      "ytd-reel-video-renderer[is-active], ytm-reel-video-renderer[is-active]"
    ) : null;
    const player = short
      ? shortPlayer?.querySelector(".html5-video-player")
        ?? document.querySelector("#shorts-player")
      : document.querySelector("#movie_player, #player .html5-video-player");
    const element = player?.querySelector("video")
      ?? shortPlayer?.querySelector("video")
      ?? (!short ? document.querySelector("main video, video.html5-main-video") : null);
    if (!element || player?.classList.contains("ad-showing") ||
        player?.classList.contains("ad-interrupting")) {
      return null;
    }

    const video = { id, title: "", category: "", format: short ? "short" : "video" };
    if (section === "live") video.format = "live";

    const metadata = playerMetadata(player, id);
    if (metadata?.mismatch === true) return null;
    if (typeof metadata?.title === "string") video.title = metadata.title;
    if (typeof metadata?.category === "string") video.category = metadata.category;
    if (!short && metadata?.live === true) video.format = "live";

    if (!video.title && short) {
      video.title = shortPlayer?.querySelector("h2, yt-shorts-video-title-view-model")?.textContent ?? "";
    }
    if (!short && canonicalMatches(id)) {
      video.title ||= document.querySelector("meta[name='title']")?.content
        || document.title.replace(/\s+- YouTube\s*$/, "");
      if (video.title === "YouTube") video.title = "";
      if (!video.category) {
        video.category = document.querySelector("meta[itemprop='genre']")?.content ?? "";
      }
    }
    return { element, video };
  }

  function playerMetadata(player, id) {
    if (typeof readYouTubeTrackerMetadata === "function") {
      return readYouTubeTrackerMetadata(player?.wrappedJSObject, window.wrappedJSObject, id);
    }

    // Chrome shares the DOM with the page but isolates its JavaScript objects.
    const target = player ?? document;
    let metadata;
    function receive(event) {
      if (typeof event.detail !== "string") return;
      try {
        metadata = JSON.parse(event.detail);
      } catch {
        // The page may dispatch its own events.
      }
    }
    target.addEventListener("youtube-tracker:metadata-response", receive);
    try {
      target.dispatchEvent(new CustomEvent("youtube-tracker:metadata-request", {
        bubbles: true,
        detail: id
      }));
    } finally {
      target.removeEventListener("youtube-tracker:metadata-response", receive);
    }
    return metadata;
  }

  function canonicalMatches(id) {
    const canonical = document.querySelector("link[rel='canonical']")?.href;
    return canonical && new URL(canonical).searchParams.get("v") === id;
  }

  function snapshot(visible) {
    const playing = visible ? currentVideo() : null;
    const element = playing?.element;
    return {
      time: performance.now(),
      wallTime: Date.now(),
      visible,
      url: location.href,
      playing,
      position: element?.currentTime,
      rate: element?.playbackRate,
      running: !!element && !element.paused && !element.ended && !element.seeking
    };
  }

  function addInterval(start, end, duration, video, watched) {
    let cursor = start;
    while (cursor < end) {
      const nextDay = new Date(cursor);
      nextDay.setHours(24, 0, 0, 0);
      const stop = Math.min(end, nextDay.getTime());
      const share = (stop - cursor) / (end - start);
      const key = dayKey(new Date(cursor));
      if (!pending.has(key)) pending.set(key, { key, siteMs: 0, videos: {} });
      const entry = pending.get(key);
      entry.siteMs += duration * share;
      if (video && watched > 0) {
        const saved = entry.videos[video.id];
        entry.videos[video.id] = {
          ...video,
          title: video.title || saved?.title || "",
          category: video.category || saved?.category || "",
          format: video.format === "video" ? saved?.format ?? "video" : video.format,
          watchedMs: (saved?.watchedMs ?? 0) + watched * share
        };
      }
      cursor = stop;
    }
  }

  function sample(event) {
    const visible = active && !document.hidden && document.hasFocus() && event?.type !== "blur";
    const next = snapshot(visible);
    const last = previous;
    previous = next;
    if (!last?.visible) return;

    const duration = next.time - last.time;
    if (duration <= 0 || duration > MAX_GAP_MS) return;

    let watched = 0;
    const lastPlayer = last.playing;
    const element = lastPlayer?.element;
    const sameVideo = next.playing?.video.id === lastPlayer?.video.id;
    const closing = !visible && location.href === last.url;
    if (element && last.running && last.rate > 0 && (sameVideo || closing) &&
        (!visible || next.playing?.element === element) && !element.seeking) {
      const progress = (element.currentTime - last.position) * 1000 / last.rate;
      // A jump in the playback position is a seek, not time spent watching.
      if (progress > 0 && progress <= duration + 250) watched = Math.min(progress, duration);
    }
    const video = sameVideo ? next.playing?.video : lastPlayer?.video;
    addInterval(next.wallTime - duration, next.wallTime, duration, video, watched);
  }

  async function flush() {
    if (sending || !pending.size) return;
    sending = true;
    const entries = [...pending.values()];
    pending.clear();
    try {
      await extensionApi.runtime.sendMessage({ type: "record", entries });
    } catch {
      // The browser can close the message channel during a reload or shutdown.
    } finally {
      sending = false;
      if (!active || document.hidden || !document.hasFocus()) void flush();
    }
  }

  function update(event) {
    sample(event);
    if (!previous.visible) void flush();
  }

  for (const event of ["focus", "blur"]) window.addEventListener(event, update);
  for (const event of ["visibilitychange", "yt-navigate-finish", "pause", "playing", "ended",
    "seeking", "seeked", "ratechange", "emptied"]) {
    document.addEventListener(event, update, true);
  }
  window.addEventListener("pagehide", event => {
    active = false;
    update(event);
  });
  window.addEventListener("pageshow", event => {
    active = true;
    update(event);
  });

  update();
  setInterval(update, 1000);
  setInterval(flush, 2000);
})();
