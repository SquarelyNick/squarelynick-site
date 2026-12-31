const DEFAULT_COUNT = 6;
const MIN_COUNT = 2;
const MAX_COUNT = 12;
const TAU = Math.PI * 2;

function clampCount(value) {
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n)) return DEFAULT_COUNT;
  return Math.min(MAX_COUNT, Math.max(MIN_COUNT, n));
}

function readParams() {
  const params = new URLSearchParams(location.search);
  return {
    obs: params.get("obs") === "1",
    count: clampCount(params.get("count")),
  };
}

function normalizeTitle(title) {
  return String(title || "").trim().toLowerCase();
}

function isClearedStatus(status) {
  return status === "Beaten" || status === "Dropped";
}

function hasPlatform(game) {
  return Boolean(String(game.platform || "").trim());
}

function isWheelCandidate(game) {
  return game.status === "Backlog" && hasPlatform(game);
}

function buildCandidatePool(games, seriesList) {
  const byTitle = new Map();
  for (const game of games) byTitle.set(normalizeTitle(game.title), game);

  const seriesTitles = new Set();
  const pool = [];

  for (const series of seriesList || []) {
    let next = null;
    for (const title of series.games || []) {
      const game = byTitle.get(normalizeTitle(title));
      if (!game) continue;
      seriesTitles.add(normalizeTitle(game.title));
      if (!next && !isClearedStatus(game.status)) next = game;
    }
    if (next && isWheelCandidate(next)) pool.push(next);
  }

  for (const game of games) {
    if (seriesTitles.has(normalizeTitle(game.title))) continue;
    if (isWheelCandidate(game)) pool.push(game);
  }

  return pool;
}

function shuffle(list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function parseColor(value) {
  const hex = value.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    const raw = hex[1].length === 3
      ? hex[1].split("").map((c) => c + c).join("")
      : hex[1];
    return [
      Number.parseInt(raw.slice(0, 2), 16),
      Number.parseInt(raw.slice(2, 4), 16),
      Number.parseInt(raw.slice(4, 6), 16),
    ];
  }
  const rgb = value.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
  return [31, 77, 58];
}

function relativeLuminance(rgb) {
  const lin = rgb.map((channel) => {
    const v = channel / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

function textOn(fill) {
  return relativeLuminance(parseColor(fill)) > 0.42 ? "#1c1a16" : "#f7f4ec";
}

function sliceColors(count) {
  const colors = [];
  for (let i = 0; i < 12; i += 1) colors.push(cssVar("--wheel-" + i) || cssVar("--fill"));
  return Array.from({ length: count }, (_, i) => colors[i % colors.length]);
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function easeOutCubic(t) {
  return 1 - (1 - t) ** 3;
}

function winnerDetail(game) {
  const bits = [];
  if (game.platform) bits.push(game.platform);
  if (game.hours !== null && game.hours !== undefined) bits.push("approx. " + game.hours + " hours");
  return bits.join(" · ");
}

function fitLabel(ctx, text, maxWidth, startSize, minSize) {
  let size = startSize;
  ctx.font = "650 " + size + "px ui-sans-serif, system-ui, sans-serif";
  while (size > minSize && ctx.measureText(text).width > maxWidth) {
    size -= 1;
    ctx.font = "650 " + size + "px ui-sans-serif, system-ui, sans-serif";
  }
  if (ctx.measureText(text).width <= maxWidth) return { text, size };
  let clipped = text;
  while (clipped.length > 1 && ctx.measureText(clipped + "…").width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return { text: clipped + "…", size };
}

function drawWheel(canvas, games) {
  const ctx = canvas.getContext("2d");
  const dpr = window.devicePixelRatio || 1;
  const cssSize = canvas.clientWidth || 720;
  const pixel = Math.round(cssSize * dpr);
  if (canvas.width !== pixel || canvas.height !== pixel) {
    canvas.width = pixel;
    canvas.height = pixel;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssSize, cssSize);

  const cx = cssSize / 2;
  const cy = cssSize / 2;
  const radius = cssSize / 2 - 6;
  const n = games.length;
  const slice = TAU / n;
  const colors = sliceColors(n);
  const ring = cssVar("--wheel-ring") || cssVar("--line");
  const hub = cssVar("--wheel-hub") || cssVar("--bg-elev");
  const hubRing = cssVar("--fill");
  const labelMax = radius * 0.62;
  const startSize = Math.max(11, Math.round(cssSize / (n > 8 ? 30 : 25)));
  const minSize = Math.max(8, Math.round(cssSize / 58));

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, TAU);
  ctx.fillStyle = ring;
  ctx.fill();

  for (let i = 0; i < n; i += 1) {
    const start = -Math.PI / 2 - slice / 2 + i * slice;
    const end = start + slice;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius - 4, start, end);
    ctx.closePath();
    ctx.fillStyle = colors[i];
    ctx.fill();

    const mid = start + slice / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(mid);
    ctx.fillStyle = textOn(colors[i]);
    ctx.textBaseline = "middle";
    const fitted = fitLabel(ctx, games[i].title, labelMax, startSize, minSize);
    ctx.font = "650 " + fitted.size + "px ui-sans-serif, system-ui, sans-serif";
    const leftSide = Math.cos(mid) < 0;
    if (leftSide) {
      ctx.rotate(Math.PI);
      ctx.textAlign = "left";
      ctx.fillText(fitted.text, -(radius - 18), 0);
    } else {
      ctx.textAlign = "right";
      ctx.fillText(fitted.text, radius - 18, 0);
    }
    ctx.restore();
  }

  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(18, cssSize * 0.055), 0, TAU);
  ctx.fillStyle = hub;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = hubRing;
  ctx.stroke();
}

function setRotation(canvas, radians) {
  canvas.style.transform = "rotate(" + radians + "rad)";
}

function targetRotation(current, winner, count, extraTurns, jitter) {
  const slice = TAU / count;
  const offset = jitter ? (Math.random() - 0.5) * slice * 0.55 : 0;
  const desired = ((-winner * slice + offset) % TAU + TAU) % TAU;
  const currentMod = ((current % TAU) + TAU) % TAU;
  let delta = desired - currentMod;
  if (delta < 0) delta += TAU;
  return current + extraTurns * TAU + delta;
}

async function main() {
  const { obs, count } = readParams();
  if (obs) document.documentElement.classList.add("obs");

  const errorEl = document.getElementById("load-error");
  const pickBtn = document.getElementById("pick-games");
  const spinBtn = document.getElementById("spin-wheel");
  const stage = document.getElementById("wheel-stage");
  const canvas = document.getElementById("wheel-canvas");
  const statusEl = document.getElementById("wheel-status");
  const resultEl = document.getElementById("wheel-result");

  pickBtn.textContent = "Pick " + count + " games";

  let data;
  let seriesData;
  try {
    const [backlogRes, seriesRes] = await Promise.all([
      fetch("/data/backlog.json"),
      fetch("/data/series.json"),
    ]);
    if (!backlogRes.ok || !seriesRes.ok) throw new Error("bad status");
    data = await backlogRes.json();
    seriesData = await seriesRes.json();
  } catch (err) {
    errorEl.hidden = false;
    return;
  }

  const pool = buildCandidatePool(data.games || [], seriesData.series || []);
  let picked = [];
  let rotation = 0;
  let spinning = false;
  let frame = 0;

  function setButtons({ pick, spin }) {
    pickBtn.disabled = !pick;
    spinBtn.disabled = !spin;
  }

  function announce(html) {
    resultEl.innerHTML = html;
  }

  function redraw() {
    if (!picked.length) return;
    drawWheel(canvas, picked);
    setRotation(canvas, rotation);
    canvas.setAttribute(
      "aria-label",
      "Wheel with " + picked.length + " games: " + picked.map((game) => game.title).join(" · ")
    );
  }

  function showPicked() {
    if (pool.length === 0) {
      stage.hidden = true;
      statusEl.textContent = "There are no games with Backlog status to spin.";
      announce("");
      setButtons({ pick: false, spin: false });
      return;
    }
    if (pool.length === 1) {
      stage.hidden = true;
      const only = pool[0];
      statusEl.textContent = "Only one Backlog game is left.";
      announce(
        "<strong>" + escapeHtml(only.title) + "</strong>" +
        (winnerDetail(only) ? "<span>" + escapeHtml(winnerDetail(only)) + "</span>" : "")
      );
      setButtons({ pick: false, spin: false });
      return;
    }

    pickBtn.disabled = false;
    if (!picked.length) {
      stage.hidden = true;
      spinBtn.disabled = true;
      statusEl.textContent = pool.length + " games are available. Pick " +
        Math.min(count, pool.length) + " to fill the wheel.";
      announce("");
    }
  }

  function pickGames() {
    if (spinning || pool.length < 2) return;
    const take = Math.min(count, pool.length);
    picked = shuffle(pool).slice(0, take);
    rotation = 0;
    stage.hidden = false;
    pickBtn.textContent = "Pick " + take + " games";
    statusEl.textContent = take + " games are on the wheel. Press Spin.";
    announce("");
    redraw();
    setButtons({ pick: true, spin: true });
  }

  function finishSpin(winner) {
    spinning = false;
    const detail = winnerDetail(winner);
    announce(
      "<strong>" + escapeHtml(winner.title) + "</strong>" +
      (detail ? "<span>" + escapeHtml(detail) + "</span>" : "")
    );
    statusEl.textContent = "The wheel picked " + winner.title + ".";
    setButtons({ pick: true, spin: true });
  }

  function spin() {
    if (spinning || picked.length < 2) return;
    spinning = true;
    setButtons({ pick: false, spin: false });
    announce("");
    statusEl.textContent = "Spinning…";

    const winnerIndex = Math.floor(Math.random() * picked.length);
    const winner = picked[winnerIndex];
    const reduce = prefersReducedMotion();
    const duration = reduce ? 280 : 4000 + Math.random() * 2000;
    const from = rotation;
    const extraTurns = reduce ? 0 : 5 + Math.floor(Math.random() * 3);
    const to = targetRotation(from, winnerIndex, picked.length, extraTurns, !reduce);
    const start = performance.now();

    function tick(now) {
      const t = Math.min(1, (now - start) / duration);
      const eased = reduce ? t : easeOutCubic(t);
      rotation = from + (to - from) * eased;
      setRotation(canvas, rotation);
      if (t < 1) {
        frame = requestAnimationFrame(tick);
        return;
      }
      rotation = to;
      setRotation(canvas, rotation);
      finishSpin(winner);
    }

    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(tick);
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  pickBtn.addEventListener("click", pickGames);
  spinBtn.addEventListener("click", spin);

  const themeObserver = new MutationObserver(() => redraw());
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", redraw);
  window.addEventListener("resize", redraw);

  showPicked();
}

main();
