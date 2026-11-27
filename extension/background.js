"use strict";

// Serialize read-modify-write operations when multiple documents report a final sample.
let writeQueue = Promise.resolve();

browser.runtime.onMessage.addListener((message, sender) => {
  if (message?.type !== "record" || sender.frameId !== 0 || sender.tab?.incognito) return;
  if (!/^https:\/\/(?:www\.|m\.)?youtube\.com\//.test(sender.url ?? "")) return;

  const write = writeQueue.then(() => record(message.entries));
  writeQueue = write.catch(error => console.error("No se pudo guardar la actividad", error));
  return write;
});

async function record(entries) {
  const days = await browser.storage.local.get(entries.map(entry => entry.key));
  const updates = {};
  for (const { key, siteMs, videos } of entries) {
    const day = days[key] ?? { siteMs: 0, videos: {} };
    day.siteMs += siteMs;
    for (const [id, video] of Object.entries(videos)) {
      const saved = day.videos[id];
      day.videos[id] = {
        ...video,
        title: video.title.slice(0, 300) || saved?.title || "",
        category: video.category.slice(0, 100) || saved?.category || "",
        format: video.format === "video" ? saved?.format ?? "video" : video.format,
        watchedMs: (saved?.watchedMs ?? 0) + video.watchedMs
      };
    }
    updates[key] = day;
  }
  await browser.storage.local.set(updates);
}
