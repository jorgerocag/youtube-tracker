"use strict";

const list = document.querySelector("#videos");
const status = document.querySelector("#status");
const template = document.querySelector("#video-row");
const periodPicker = document.querySelector(".periods");
const categoryChart = document.querySelector("#category-chart");
const categoryBars = document.querySelector("#category-bars");
const dailyChart = document.querySelector("#daily-chart");
const dailyBars = document.querySelector("#daily-bars");
const chartRow = document.querySelector("#chart-row");
const dayFormat = new Intl.DateTimeFormat("es", {
  day: "numeric", month: "short", timeZone: "UTC"
});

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

function categoryLabel(category) {
  return categories.get(category) ?? (category || "Sin categoría");
}

function renderBars(chart, bars, entries) {
  const maxTime = entries.reduce((max, [, ms]) => Math.max(max, ms), 0);
  const rows = document.createDocumentFragment();

  for (const [label, watchedMs] of entries) {
    const row = chartRow.content.cloneNode(true);
    row.querySelector(".chart-label").textContent = label;
    row.querySelector(".watched").textContent = formatTime(watchedMs);
    row.querySelector(".chart-fill").style.setProperty(
      "--bar-size", `${maxTime ? 100 * watchedMs / maxTime : 0}%`
    );
    rows.append(row);
  }

  bars.replaceChildren(rows);
  chart.hidden = entries.length === 0;
}

function render(days) {
  let siteMs = 0;
  let videoMs = 0;
  const merged = new Map();
  const watchedByDay = [];
  for (const [key, day] of days) {
    let dailyMs = 0;
    siteMs += day?.siteMs ?? 0;
    for (const video of Object.values(day?.videos ?? {})) {
      const saved = merged.get(video.id);
      dailyMs += video.watchedMs;
      merged.set(video.id, {
        ...video,
        title: video.title || saved?.title || "",
        category: video.category || saved?.category || "",
        format: video.format === "video" ? saved?.format ?? "video" : video.format,
        watchedMs: (saved?.watchedMs ?? 0) + video.watchedMs
      });
    }
    videoMs += dailyMs;
    watchedByDay.push([dayFormat.format(new Date(key.slice(4))), dailyMs]);
  }

  document.querySelector("#site-time").textContent = formatTime(siteMs);
  document.querySelector("#video-time").textContent = formatTime(videoMs);
  document.querySelector("#count").textContent = merged.size || "";
  status.hidden = merged.size > 0;
  status.textContent = "Todavía no hay vídeos registrados en este período.";

  const watchedByCategory = new Map();
  const rows = document.createDocumentFragment();
  for (const video of [...merged.values()].sort((a, b) => b.watchedMs - a.watchedMs)) {
    const row = template.content.cloneNode(true);
    const title = row.querySelector("a");
    title.textContent = video.title || `Vídeo ${video.id}`;
    title.href = video.format === "short"
      ? `https://www.youtube.com/shorts/${encodeURIComponent(video.id)}`
      : `https://www.youtube.com/watch?v=${encodeURIComponent(video.id)}`;
    const category = categoryLabel(video.category);
    if (video.watchedMs > 0) {
      watchedByCategory.set(category, (watchedByCategory.get(category) ?? 0) + video.watchedMs);
    }
    row.querySelector(".type").textContent = `${formats[video.format]} · ${category}`;
    row.querySelector(".watched").textContent = formatTime(video.watchedMs);
    rows.append(row);
  }
  list.replaceChildren(rows);
  renderBars(dailyChart, dailyBars, watchedByDay);
  renderBars(categoryChart, categoryBars, [...watchedByCategory].sort((a, b) => b[1] - a[1]));
}

let refreshId = 0;
async function refresh() {
  const current = ++refreshId;
  const period = periodPicker.querySelector(":checked").value;
  const today = new Date();
  const firstDay = new Date(today);
  if (period === "week") firstDay.setDate(today.getDate() - 6);
  if (period === "month") firstDay.setDate(1);
  const end = dayKey(today);
  const keys = [];
  for (const date = firstDay; dayKey(date) <= end; date.setDate(date.getDate() + 1)) {
    keys.push(dayKey(date));
  }

  try {
    const data = await browser.storage.local.get(keys);
    if (current !== refreshId) return;
    render(keys.map(key => [key, data[key]]));
  } catch {
    if (current !== refreshId) return;
    categoryChart.hidden = true;
    dailyChart.hidden = true;
    status.hidden = false;
    status.textContent = "No se pudo leer la actividad. Vuelve a abrir el panel.";
  }
}

periodPicker.addEventListener("change", refresh);
browser.storage.onChanged.addListener((_changes, area) => {
  if (area === "local") void refresh();
});
void refresh();
