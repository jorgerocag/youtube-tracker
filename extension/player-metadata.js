"use strict";

const readYouTubeTrackerMetadata = (player, pageWindow, id) => {
  const metadata = {};
  try {
    const data = player?.getVideoData?.();
    if (data?.video_id && data.video_id !== id) return { mismatch: true };
    if (data?.video_id === id) {
      if (typeof data.title === "string") metadata.title = data.title;
      if (data.isLive === true) metadata.live = true;
    }

    const response = player?.getPlayerResponse?.();
    for (const candidate of [response, pageWindow?.ytInitialPlayerResponse]) {
      const details = candidate?.videoDetails;
      if (details?.videoId !== id) continue;
      const info = candidate.microformat?.playerMicroformatRenderer;
      if (!metadata.title && typeof details.title === "string") metadata.title = details.title;
      if (!metadata.category && typeof info?.category === "string") metadata.category = info.category;
      if (details.isLiveContent === true || info?.liveBroadcastDetails) metadata.live = true;
    }
  } catch {
    // YouTube can replace its player while switching videos.
  }
  return metadata;
};
