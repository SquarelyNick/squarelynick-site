const UNFINISHED_STATUSES = ["Backlog", "Playing"];
const CLEARED_STATUSES = ["Beaten", "Dropped"];

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function tally(values) {
  const counts = {};
  for (const v of values) counts[v] = (counts[v] ?? 0) + 1;
  return Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

function isCleared(game) {
  return game.status === "Beaten" || game.status === "Dropped";
}

function titleKey(title) {
  return String(title || "").trim().toLowerCase();
}

function allTimeFinishedCount(backlogGames, rankingGames) {
  const keys = new Set();
  for (const game of rankingGames) {
    if (String(game.finished || "").trim().toLowerCase() === "yes") keys.add(titleKey(game.game));
  }
  for (const game of backlogGames) {
    if (game.status === "Beaten") keys.add(titleKey(game.title));
  }
  keys.delete("");
  return keys.size;
}

function details(game) {
  return [game.genre, game.platform, game.hours === null ? "" : "approx. " + game.hours + " hours"].filter(Boolean).join(" · ");
}

function dash(value) {
  return value ? escapeHtml(value) : "—";
}

function statusHtml(game) {
  const text = escapeHtml(game.status);
  if (game.status === "Beaten") return `<span class="status-beaten">${text}</span>`;
  if (game.status === "Dropped") return `<span class="status-dropped">${text}</span>`;
  return text;
}

function formatHoursLeft(games) {
  const unfinished = games.filter((g) => !isCleared(g));
  const known = unfinished.filter((g) => g.hours !== null);
  const sum = known.reduce((total, g) => total + g.hours, 0);
  const rounded = Math.round(sum);
  const prefix = known.length < unfinished.length ? "~" : "";
  return prefix + rounded.toLocaleString("en-US");
}

function renderBars(el, rows) {
  const max = Math.max(1, ...rows.map(([, n]) => n));
  el.innerHTML = rows.map(([label, n]) => `
    <div class="bar-row">
      <div class="bar-label">${escapeHtml(label)}</div>
      <div class="bar-track"><span style="width:${(n / max) * 100}%"></span></div>
      <div class="bar-value">${n}</div>
    </div>
  `).join("");
}

function fillSelect(select, options) {
  select.innerHTML = options.map(([value, label]) =>
    `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`
  ).join("");
}

async function main() {
  const errorEl = document.getElementById("load-error");
  let data;
  let replayGames = [];
  let rankingGames = null;
  try {
    const res = await fetch("/data/backlog.json");
    if (!res.ok) throw new Error("bad status");
    data = await res.json();
  } catch (err) {
    errorEl.hidden = false;
    return;
  }
  try {
    const rankingsRes = await fetch("/data/rankings.json");
    if (rankingsRes.ok) {
      const rankingsData = await rankingsRes.json();
      rankingGames = rankingsData.games || [];
    }
  } catch (err) {
    rankingGames = null;
  }
  try {
    const replayRes = await fetch("/data/replay.json");
    if (replayRes.ok) {
      const replayData = await replayRes.json();
      replayGames = replayData.games || [];
    }
  } catch (err) {
    replayGames = [];
  }

  const games = data.games;
  const genres = tally(games.map((g) => g.genre));
  const platforms = tally(games.map((g) => g.platform || "Not listed"));

  document.getElementById("summary").textContent =
    "Follow along as I work through my game backlog on stream.";

  const beaten = games.filter((g) => g.status === "Beaten").length;
  const dropped = games.filter((g) => g.status === "Dropped").length;
  const playing = games.filter((g) => g.status === "Playing");
  const cleared = games.filter(isCleared).length;
  const remaining = games.length - cleared;
  const unfinished = games.filter((g) => !isCleared(g));
  const knownUnfinishedHours = unfinished.filter((g) => g.hours !== null).length;
  const missingUnfinishedHours = unfinished.length - knownUnfinishedHours;

  const metrics = [
    [remaining, "On the backlog", playing.length ? playing.length + " now playing" : "Games still to play"],
    [cleared, "Cleared", beaten + " beaten · " + dropped + " dropped"],
    [formatHoursLeft(games), "Hours left", missingUnfinishedHours ? "Approx. total; some games have no estimate" : "Approx. hours for unfinished games"],
  ];
  if (rankingGames) {
    metrics.push([
      allTimeFinishedCount(games, rankingGames),
      "All-time finished",
      "Ranked finishes plus backlog games marked Beaten",
    ]);
  }
  document.getElementById("metrics").innerHTML = metrics.map(([value, label, detail]) => `
    <div class="metric">
      <strong>${value}</strong>
      <span>${label}</span>
      ${detail ? `<small>${detail}</small>` : ""}
    </div>
  `).join("");

  document.getElementById("as-of").textContent = data.asOf ? "Status as of " + data.asOf + "." : "";

  const justFinishedEl = document.getElementById("just-finished");
  const justFinishedTitle = data.justFinished || null;
  if (justFinishedTitle) {
    const finishedGame = games.find((g) => g.title === justFinishedTitle);
    const platform = finishedGame ? (finishedGame.platform || "—") : "";
    const rating = finishedGame && finishedGame.rating ? finishedGame.rating : "";
    const detail = [platform, rating ? "Rating " + rating : ""].filter(Boolean).join(" · ");
    justFinishedEl.innerHTML = `<ul class="rows">
      <li>
        <span></span>
        <div><div>${escapeHtml(justFinishedTitle)}</div>${detail ? `<div class="detail">${escapeHtml(detail)}</div>` : ""}</div>
        <span class="pill">Beaten</span>
      </li>
    </ul>`;
  } else {
    justFinishedEl.innerHTML = "<p>The last game I finish will show up here.</p>";
  }

  const nowPlaying = document.getElementById("now-playing");
  if (playing.length) {
    nowPlaying.innerHTML = `<ul class="rows">${playing.map((g) => `
      <li>
        <span></span>
        <div><div>${escapeHtml(g.title)}</div><div class="detail">${escapeHtml(details(g))}</div></div>
        <span class="pill">Playing</span>
      </li>`).join("")}</ul>`;
  } else {
    nowPlaying.innerHTML = "<p>The opening game hasn't been chosen yet.</p>";
  }

  fillSelect(document.getElementById("genre"), [
    ["All", "All genres"],
    ...genres.map(([name, n]) => [name, name + " (" + n + ")"]),
  ]);
  fillSelect(document.getElementById("platform"), [
    ["All", "All platforms"],
    ...platforms.map(([name]) => [name, name]),
  ]);

  renderBars(document.getElementById("genre-bars"), genres);
  renderBars(document.getElementById("platform-bars"), platforms);
  const knownHours = games.filter((g) => g.hours !== null).length;
  const totalHours = games.reduce((sum, g) => sum + (g.hours ?? 0), 0);
  document.getElementById("hours-note").textContent =
    "The " + knownHours + " games with a time estimate add up to approximately " +
    totalHours.toLocaleString("en-US") + " hours.";

  const state = {
    query: "",
    genre: "All",
    status: "All",
    platform: "All",
    sort: "default",
    list: "unfinished",
  };

  const queryEl = document.getElementById("query");
  const genreEl = document.getElementById("genre");
  const statusEl = document.getElementById("status");
  const platformEl = document.getElementById("platform");
  const sortEl = document.getElementById("sort");
  const resetEl = document.getElementById("reset");
  const genreField = document.getElementById("genre-field");
  const statusField = document.getElementById("status-field");
  const replayPlatforms = tally(replayGames.map((g) => g.platform || "Not listed"));

  function isReplayList() {
    return state.list === "replay";
  }

  function statusesForList() {
    return state.list === "cleared" ? CLEARED_STATUSES : UNFINISHED_STATUSES;
  }

  function fillStatusSelect() {
    const allowed = statusesForList();
    if (state.status !== "All" && !allowed.includes(state.status)) state.status = "All";
    fillSelect(statusEl, [
      ["All", state.list === "cleared" ? "All cleared" : "All unfinished"],
      ...allowed.map((s) => [s, s]),
    ]);
    statusEl.value = state.status;
  }

  function fillPlatformSelect() {
    const rows = isReplayList() ? replayPlatforms : platforms;
    if (state.platform !== "All" && !rows.some(([name]) => name === state.platform)) state.platform = "All";
    fillSelect(platformEl, [
      ["All", "All platforms"],
      ...rows.map(([name]) => [name, name]),
    ]);
    platformEl.value = state.platform;
  }

  function fillSortSelect() {
    const options = isReplayList()
      ? [["default", "Original order"], ["title", "Title A–Z"]]
      : [
          ["default", "Original order"],
          ["title", "Title A–Z"],
          ["short", "Shortest first"],
          ["long", "Longest first"],
        ];
    if (!options.some(([value]) => value === state.sort)) state.sort = "default";
    fillSelect(sortEl, options);
    sortEl.value = state.sort;
  }

  function syncListControls() {
    const replay = isReplayList();
    genreField.hidden = replay;
    statusField.hidden = replay;
    if (replay) {
      state.genre = "All";
      state.status = "All";
      genreEl.value = "All";
    } else {
      fillStatusSelect();
    }
    fillPlatformSelect();
    fillSortSelect();
  }

  function listGames() {
    if (isReplayList()) return replayGames;
    return games.filter((g) => state.list === "cleared" ? isCleared(g) : !isCleared(g));
  }

  function filteredGames() {
    const q = state.query.trim().toLowerCase();
    const list = listGames().filter((g) => {
      if (!isReplayList()) {
        if (state.genre !== "All" && g.genre !== state.genre) return false;
        if (state.status !== "All" && g.status !== state.status) return false;
      }
      if (state.platform !== "All" && (g.platform || "Not listed") !== state.platform) return false;
      if (!q) return true;
      const fields = isReplayList()
        ? [g.title, g.platform]
        : [g.title, g.genre, g.platform, g.status, g.rating];
      return fields.some((v) => String(v || "").toLowerCase().includes(q));
    });
    const copy = list.slice();
    if (state.sort === "short") copy.sort((a, b) => (a.hours ?? Infinity) - (b.hours ?? Infinity));
    if (state.sort === "long") copy.sort((a, b) => (b.hours ?? -Infinity) - (a.hours ?? -Infinity));
    if (state.sort === "title") copy.sort((a, b) => a.title.localeCompare(b.title));
    return copy;
  }

  function renderTable() {
    const pool = listGames();
    const filtered = filteredGames();
    const active = state.query !== "" || state.genre !== "All" || state.status !== "All" || state.platform !== "All";
    resetEl.hidden = !active;
    const listLabel = state.list === "cleared" ? "cleared" : state.list === "replay" ? "replay" : "unfinished";
    document.getElementById("showing").textContent =
      "Showing " + filtered.length + " of " + pool.length + " " + listLabel + " games.";

    const wrap = document.getElementById("table-wrap");
    if (!filtered.length) {
      wrap.innerHTML = `<p class="empty-list">${
        pool.length
          ? "No games match these filters."
          : state.list === "cleared"
            ? "No games have been cleared yet."
            : state.list === "replay"
              ? "No replay games are on the list."
              : "No unfinished games are on the list."
      }</p>`;
      return;
    }

    if (isReplayList()) {
      wrap.innerHTML = `<table>
        <thead><tr>
          <th>Game</th><th>Platform</th>
        </tr></thead>
        <tbody>
          ${filtered.map((g) => `<tr>
            <td>${escapeHtml(g.title)}</td>
            <td>${g.platform ? escapeHtml(g.platform) : "—"}</td>
          </tr>`).join("")}
        </tbody>
      </table>`;
      return;
    }

    wrap.innerHTML = `<table>
      <thead><tr>
        <th>Game</th><th>Genre</th><th>Platform</th><th class="num">Approx. Hours</th>
        <th>Status</th><th class="num">Rating</th>
      </tr></thead>
      <tbody>
        ${filtered.map((g) => `<tr>
          <td>${escapeHtml(g.title)}</td>
          <td>${escapeHtml(g.genre)}</td>
          <td>${g.platform ? escapeHtml(g.platform) : "—"}</td>
          <td class="num">${g.hours === null ? "—" : g.hours}</td>
          <td>${statusHtml(g)}</td>
          <td class="num">${dash(g.rating)}</td>
        </tr>`).join("")}
      </tbody>
    </table>`;
  }

  queryEl.addEventListener("input", () => { state.query = queryEl.value; renderTable(); });
  genreEl.addEventListener("change", () => { state.genre = genreEl.value; renderTable(); });
  statusEl.addEventListener("change", () => { state.status = statusEl.value; renderTable(); });
  platformEl.addEventListener("change", () => { state.platform = platformEl.value; renderTable(); });
  sortEl.addEventListener("change", () => { state.sort = sortEl.value; renderTable(); });
  resetEl.addEventListener("click", () => {
    state.query = "";
    state.genre = "All";
    state.status = "All";
    state.platform = "All";
    queryEl.value = "";
    genreEl.value = "All";
    statusEl.value = "All";
    platformEl.value = "All";
    renderTable();
  });
  document.querySelectorAll("[data-list]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.list = btn.dataset.list;
      document.querySelectorAll("[data-list]").forEach((other) => {
        other.setAttribute("aria-pressed", other === btn ? "true" : "false");
      });
      syncListControls();
      renderTable();
    });
  });

  syncListControls();
  renderTable();
}

main();
