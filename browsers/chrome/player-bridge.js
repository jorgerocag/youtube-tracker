"use strict";

// This script runs in the page world. It only reads player metadata.
document.addEventListener("youtube-tracker:metadata-request", event => {
  const id = event.detail;
  if (typeof id !== "string" || !/^[\w-]{11}$/.test(id)) return;

  const target = event.target;
  const player = target instanceof HTMLElement ? target : null;
  const metadata = readYouTubeTrackerMetadata(player, window, id);
  target.dispatchEvent(new CustomEvent("youtube-tracker:metadata-response", {
    detail: JSON.stringify(metadata)
  }));
}, true);
