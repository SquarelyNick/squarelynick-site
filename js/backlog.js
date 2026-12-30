const STATUSES = ["Backlog", "Playing", "Beaten", "Dropped"];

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

function details(game) {
  return [game.genre, game.platform, game.hours === null ? "" : game.hours + " hours"].filter(Boolean).join(" · ");
}

function dash(value) {
  return value ? escapeHtml(value) : "—";
}

function statusHtml(game) {
  const text = escapeHtml(game.status);
  return game.status === "Beaten" ? `<span class="status-beaten">${text}</span>` : text;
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
  try {
    const res = await fetch("/data/backlog.json");
    if (!res.ok) throw new Error("bad status");
    data = await res.json();
  } catch (err) {
    errorEl.hidden = false;
    return;
  }

  const games = data.games;
  const upNextTitles = data.upNext || [];
  const genres = tally(games.map((g) => g.genre));
  const platforms = tally(games.map((g) => g.platform || "Not listed"));

  document.getElementById("summary").textContent =
    "Follow along as I work through " + games.length + " games on stream starting in 2027.";

  const beaten = games.filter((g) => g.status === "Beaten").length;
  const dropped = games.filter((g) => g.status === "Dropped").length;
  const playing = games.filter((g) => g.status === "Playing");
  const cleared = games.filter(isCleared).length;
  const remaining = games.length - cleared;
  const next = upNextTitles
    .map((title) => games.find((g) => g.title === title))
    .filter(Boolean);
  const totalHours = games.reduce((sum, g) => sum + (g.hours ?? 0), 0);
  const knownHours = games.filter((g) => g.hours !== null).length;

  document.getElementById("cleared").textContent = "Cleared " + cleared + " / " + games.length;
  const bar = document.querySelector(".progress");
  bar.setAttribute("aria-valuemax", String(games.length));
  bar.setAttribute("aria-valuenow", String(cleared));
  document.getElementById("progress-fill").style.width =
    (games.length ? (cleared / games.length) * 100 : 0) + "%";

  document.getElementById("metrics").innerHTML = [
    [beaten, "Beaten", ""],
    [dropped, "Dropped", ""],
    [playing.length, "Playing", ""],
    [remaining, "Remaining", "Includes games currently being played"],
  ].map(([value, label, detail]) => `
    <div class="metric">
      <strong>${value}</strong>
      <span>${label}</span>
      ${detail ? `<small>${detail}</small>` : ""}
    </div>
  `).join("");

  document.getElementById("as-of").textContent = data.asOf ? "Status as of " + data.asOf + "." : "";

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

  const upNext = document.getElementById("up-next");
  if (next.length) {
    upNext.innerHTML = `<ul class="rows">${next.map((g, i) => `
      <li>
        <span class="lead">${i + 1}</span>
        <div><div>${escapeHtml(g.title)}</div><div class="detail">${escapeHtml(details(g))}</div></div>
        <span></span>
      </li>`).join("")}</ul>`;
  } else {
    upNext.innerHTML = "<p>Upcoming games will be listed here once they're chosen.</p>";
  }

  fillSelect(document.getElementById("genre"), [
    ["All", "All genres"],
    ...genres.map(([name, n]) => [name, name + " (" + n + ")"]),
  ]);
  fillSelect(document.getElementById("status"), [
    ["All", "All statuses"],
    ...STATUSES.map((s) => [s, s]),
  ]);
  fillSelect(document.getElementById("platform"), [
    ["All", "All platforms"],
    ...platforms.map(([name]) => [name, name]),
  ]);

  renderBars(document.getElementById("genre-bars"), genres);
  renderBars(document.getElementById("platform-bars"), platforms);
  document.getElementById("hours-note").textContent =
    "The " + knownHours + " games with a time estimate add up to approximately " +
    totalHours.toLocaleString("en-US") + " hours.";

  const state = {
    query: "",
    genre: "All",
    status: "All",
    platform: "All",
    sort: "default",
    view: "list",
  };

  const queryEl = document.getElementById("query");
  const genreEl = document.getElementById("genre");
  const statusEl = document.getElementById("status");
  const platformEl = document.getElementById("platform");
  const sortEl = document.getElementById("sort");
  const resetEl = document.getElementById("reset");

  function filteredGames() {
    const q = state.query.trim().toLowerCase();
    const list = games.filter((g) => {
      if (state.genre !== "All" && g.genre !== state.genre) return false;
      if (state.status !== "All" && g.status !== state.status) return false;
      if (state.platform !== "All" && (g.platform || "Not listed") !== state.platform) return false;
      if (!q) return true;
      return [g.title, g.genre, g.platform, g.status, g.verdict, g.rating, g.recommendation]
        .some((v) => String(v).toLowerCase().includes(q));
    });
    const copy = list.slice();
    if (state.sort === "short") copy.sort((a, b) => (a.hours ?? Infinity) - (b.hours ?? Infinity));
    if (state.sort === "long") copy.sort((a, b) => (b.hours ?? -Infinity) - (a.hours ?? -Infinity));
    if (state.sort === "title") copy.sort((a, b) => a.title.localeCompare(b.title));
    return copy;
  }

  function renderTable() {
    const filtered = filteredGames();
    const active = state.query !== "" || state.genre !== "All" || state.status !== "All" || state.platform !== "All";
    resetEl.hidden = !active;
    document.getElementById("showing").textContent =
      "Showing " + filtered.length + " of " + games.length + " games.";

    const wrap = document.getElementById("table-wrap");
    if (!filtered.length) {
      wrap.innerHTML = "";
      return;
    }

    if (state.view === "list") {
      wrap.innerHTML = `<table>
        <thead><tr>
          <th>Game</th><th>Genre</th><th>Platform</th><th class="num">Hours</th>
          <th>Status</th><th>Verdict</th><th class="num">Rating</th>
        </tr></thead>
        <tbody>
          ${filtered.map((g) => `<tr>
            <td>${escapeHtml(g.title)}</td>
            <td>${escapeHtml(g.genre)}</td>
            <td>${g.platform ? escapeHtml(g.platform) : "—"}</td>
            <td class="num">${g.hours === null ? "—" : g.hours}</td>
            <td>${statusHtml(g)}</td>
            <td>${dash(g.verdict)}</td>
            <td class="num">${dash(g.rating)}</td>
          </tr>`).join("")}
        </tbody>
      </table>`;
    } else {
      wrap.innerHTML = `<table>
        <thead><tr>
          <th>Game</th><th>Genre</th><th>Status</th><th>Verdict</th>
          <th class="num">Rating</th><th>Who should play</th>
        </tr></thead>
        <tbody>
          ${filtered.map((g) => `<tr>
            <td>${escapeHtml(g.title)}</td>
            <td>${escapeHtml(g.genre)}</td>
            <td>${statusHtml(g)}</td>
            <td>${dash(g.verdict)}</td>
            <td class="num">${dash(g.rating)}</td>
            <td>${dash(g.recommendation)}</td>
          </tr>`).join("")}
        </tbody>
      </table>`;
    }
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
  document.querySelectorAll(".segmented button").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.view = btn.dataset.view;
      document.querySelectorAll(".segmented button").forEach((other) => {
        other.setAttribute("aria-pressed", other === btn ? "true" : "false");
      });
      renderTable();
    });
  });

  renderTable();
}

main();
