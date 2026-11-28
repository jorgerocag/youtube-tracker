"use strict";

const extensionApi = globalThis.browser ?? globalThis.chrome;
const list = document.querySelector("#videos");
const status = document.querySelector("#status");
const template = document.querySelector("#video-row");
const periodPicker = document.querySelector(".periods");

const formats = { short: "Short", live: "Directo", video: "Vídeo" };
const categories = new Map([
  ["Autos & Vehicles", "Motor"], ["Comedy", "Comedia"], ["Education", "Educación"],
  ["Entertainment", "Entretenimiento"], ["Film & Animation", "Cine y animación"],
  ["Gaming", "Videojuegos"], ["Howto & Style", "Tutoriales y estilo"],
  ["Music", "Música"], ["News & Politics", "Noticias y política"],
  ["Nonprofits & Activism", "ONG y activismo"], ["People & Blogs", "Personas y blogs"],
  ["Pets & Animals", "Mascotas y animales"], ["Science & Technology", "Ciencia y tecnología"],
  ["Sports", "Deportes"], ["Travel & Events", "Viajes y eventos"]
]);

function formatTime(ms) {
  const seconds = Math.floor(ms / 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  if (hours) return `${hours} h ${minutes} min`;
  if (minutes) return `${minutes} min ${seconds % 60} s`;
  return ms > 0 && !seconds ? "< 1 s" : `${seconds} s`;
}

function render(days) {
  let siteMs = 0;
  let videoMs = 0;
  const merged = new Map();
  for (const day of days) {
    siteMs += day.siteMs;
    for (const video of Object.values(day.videos)) {
      const saved = merged.get(video.id);
      videoMs += video.watchedMs;
      merged.set(video.id, {
        ...video,
        title: video.title || saved?.title || "",
        category: video.category || saved?.category || "",
        format: video.format === "video" ? saved?.format ?? "video" : video.format,
        watchedMs: (saved?.watchedMs ?? 0) + video.watchedMs
      });
    }
  }

  document.querySelector("#site-time").textContent = formatTime(siteMs);
  document.querySelector("#video-time").textContent = formatTime(videoMs);
  document.querySelector("#count").textContent = merged.size || "";
  status.hidden = merged.size > 0;
  status.textContent = "Todavía no hay vídeos registrados en este período.";

  const rows = document.createDocumentFragment();
  for (const video of [...merged.values()].sort((a, b) => b.watchedMs - a.watchedMs)) {
    const row = template.content.cloneNode(true);
    const title = row.querySelector("a");
    title.textContent = video.title || `Vídeo ${video.id}`;
    title.href = video.format === "short"
      ? `https://www.youtube.com/shorts/${encodeURIComponent(video.id)}`
      : `https://www.youtube.com/watch?v=${encodeURIComponent(video.id)}`;
    const category = categories.get(video.category) ?? (video.category || "Sin categoría");
    row.querySelector(".type").textContent = `${formats[video.format]} · ${category}`;
    row.querySelector(".watched").textContent = formatTime(video.watchedMs);
    rows.append(row);
  }
  list.replaceChildren(rows);
}

let refreshId = 0;
async function refresh() {
  const current = ++refreshId;
  const period = periodPicker.querySelector(":checked").value;
  const today = new Date();
  const firstDay = new Date(today);
  if (period === "week") firstDay.setDate(today.getDate() - 6);
  const start = dayKey(firstDay);
  const end = dayKey(today);

  try {
    const data = await extensionApi.storage.local.get(period === "today" ? end : null);
    if (current !== refreshId) return;
    const days = Object.keys(data).sort()
      .filter(key => key.startsWith("day:") && (period === "all" || key >= start && key <= end))
      .map(key => data[key]);
    render(days);
  } catch {
    if (current !== refreshId) return;
    status.hidden = false;
    status.textContent = "No se pudo leer la actividad. Vuelve a abrir el panel.";
  }
}

periodPicker.addEventListener("change", refresh);
extensionApi.storage.onChanged.addListener((_changes, area) => {
  if (area === "local") void refresh();
});
void refresh();
