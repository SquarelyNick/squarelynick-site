const REFRESH_MS = 10 * 60 * 1000;
const TITLE_MAX_WIDTH = 374;
const TITLE_START = 26;
const TITLE_MIN = 18;
const PLAYING_TAB = "0,0 110,0 96,72 0,72";
const FALLBACK_TAB = "0,0 18,0 8,72 0,72";

const barEl = document.getElementById("bar");
const tabShape = document.getElementById("tab-shape");
const playingView = document.getElementById("playing-view");
const fallbackView = document.getElementById("fallback-view");
const titleEl = document.getElementById("title");
const leftEl = document.getElementById("left");
const fallbackCountEl = document.getElementById("fallback-count");

let lastGood = null;
let measureCtx = null;

function statusOf(game) {
  return String((game && game.status) || "").trim().toLowerCase();
}

function parseBacklog(data) {
  const games = Array.isArray(data && data.games) ? data.games : [];
  let left = 0;
  let title = "";
  for (const game of games) {
    const status = statusOf(game);
    if (status === "backlog" || status === "playing") left += 1;
    if (!title && status === "playing") title = String(game.title || "").trim();
  }
  return { left, title };
}

function measureTitle(text, size) {
  if (!measureCtx) {
    measureCtx = document.createElement("canvas").getContext("2d");
  }
  measureCtx.font = "800 " + size + "px Montserrat, sans-serif";
  return measureCtx.measureText(text).width;
}

function fitTitle(text) {
  for (let size = TITLE_START; size >= TITLE_MIN; size -= 1) {
    if (measureTitle(text, size) <= TITLE_MAX_WIDTH) return { text, size };
  }
  let end = text.length;
  while (end > 0) {
    end -= 1;
    const candidate = text.slice(0, end).trimEnd() + "…";
    if (measureTitle(candidate, TITLE_MIN) <= TITLE_MAX_WIDTH) {
      return { text: candidate, size: TITLE_MIN };
    }
  }
  return { text: "…", size: TITLE_MIN };
}

function render(state) {
  const hasTitle = Boolean(state.title);
  tabShape.setAttribute("points", hasTitle ? PLAYING_TAB : FALLBACK_TAB);
  playingView.hidden = !hasTitle;
  fallbackView.hidden = hasTitle;
  if (hasTitle) {
    const fitted = fitTitle(state.title);
    titleEl.textContent = fitted.text;
    titleEl.style.fontSize = fitted.size + "px";
    leftEl.textContent = state.left + " LEFT";
  } else {
    fallbackCountEl.textContent = String(state.left);
  }
  barEl.hidden = false;
}

async function fetchBacklog() {
  const res = await fetch("/data/backlog.json?t=" + Date.now(), { cache: "no-store" });
  if (!res.ok) throw new Error("bad status");
  return res.json();
}

async function refresh() {
  try {
    const data = await fetchBacklog();
    lastGood = parseBacklog(data);
    render(lastGood);
  } catch (err) {
    if (lastGood) render(lastGood);
  }
}

async function main() {
  try {
    if (new URLSearchParams(location.search).get("obs") === "1") {
      document.documentElement.classList.add("obs");
    }
  } catch (err) {}

  try {
    await document.fonts.ready;
  } catch (err) {}

  await refresh();
  setInterval(refresh, REFRESH_MS);
}

main();
