const BANDS = [
  { value: "9", label: "9.0 and above", min: 9 },
  { value: "8", label: "8.0–8.9", min: 8 },
  { value: "7", label: "7.0–7.9", min: 7 },
  { value: "6", label: "6.0–6.9", min: 6 },
  { value: "5", label: "5.0–5.9", min: 5 },
  { value: "below5", label: "Below 5.0", min: -Infinity },
];

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function bandOf(score) {
  if (String(score).trim() === "" || !Number.isFinite(Number(score))) return "";
  const n = Number(score);
  return BANDS.find((b) => n >= b.min)?.value ?? "";
}

function decades(values) {
  const counts = {};
  for (const v of values) {
    if (!/^\d{4}$/.test(String(v).trim())) continue;
    const key = String(Math.floor(Number(v) / 10) * 10);
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return Object.entries(counts).sort((a, b) => Number(a[0]) - Number(b[0]));
}

function compareDesc(a, b) {
  const av = String(a).trim() === "" ? -Infinity : Number(a);
  const bv = String(b).trim() === "" ? -Infinity : Number(b);
  if (av === bv) return 0;
  return bv > av ? 1 : -1;
}

function dash(value) {
  return value ? escapeHtml(value) : "—";
}

function renderBars(el, rows) {
  const max = Math.max(1, ...rows.map((row) => row.value));
  el.innerHTML = rows.map((row) => `
    <div class="bar-row">
      <div class="bar-label">${escapeHtml(row.label)}</div>
      <div class="bar-track"><span style="width:${(row.value / max) * 100}%"></span></div>
      <div class="bar-value">${row.display}</div>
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
    const res = await fetch("/data/rankings.json");
    if (!res.ok) throw new Error("bad status");
    data = await res.json();
  } catch (err) {
    errorEl.hidden = false;
    return;
  }

  const games = data.games.map((row, i) => ({
    rank: i + 1,
    game: row.game,
    yearPlayed: row.yearPlayed,
    yearReleased: row.yearReleased,
    finished: row.finished,
    score: row.score,
  }));

  document.getElementById("summary").textContent =
    "My " + games.length + " ranked single-player games, from my favorites down.";

  const scored = games.filter((g) => g.score.trim() !== "" && Number.isFinite(Number(g.score)));
  const average = scored.length ? scored.reduce((sum, g) => sum + Number(g.score), 0) / scored.length : 0;
  const finishedCount = games.filter((g) => g.finished === "Yes").length;
  const years = Array.from(new Set(games.map((g) => g.yearPlayed).filter(Boolean)))
    .sort((a, b) => Number(b) - Number(a));
  const finishOptions = Array.from(new Set(games.map((g) => g.finished).filter(Boolean))).sort().reverse();
  const released = decades(games.map((g) => g.yearReleased));

  fillSelect(document.getElementById("band"), [
    ["All", "All scores"],
    ...BANDS.map((b) => [b.value, b.label]),
  ]);
  fillSelect(document.getElementById("finished"), [
    ["All", "All games"],
    ...finishOptions.map((v) => [v, v]),
  ]);
  fillSelect(document.getElementById("year"), [
    ["All", "All years"],
    ...years.map((v) => [v, v]),
  ]);
  fillSelect(document.getElementById("decade"), [
    ["All", "All decades"],
    ...released.map(([v]) => [v, v + "s"]),
  ]);

  document.getElementById("overview-text").textContent =
    "I've finished " + finishedCount + " of these " + games.length +
    " games. The average score across the list is " + average.toFixed(1) + ".";

  renderBars(
    document.getElementById("score-bars"),
    BANDS.map((b) => {
      const n = games.filter((g) => bandOf(g.score) === b.value).length;
      return { label: b.label, value: n, display: String(n) };
    }).filter((b) => b.value > 0)
  );
  renderBars(
    document.getElementById("decade-bars"),
    released.map(([v, n]) => ({ label: v + "s", value: n, display: String(n) }))
  );

  const state = {
    query: "",
    band: "All",
    finished: "All",
    year: "All",
    decade: "All",
    sort: "rank",
  };

  const queryEl = document.getElementById("query");
  const bandEl = document.getElementById("band");
  const finishedEl = document.getElementById("finished");
  const yearEl = document.getElementById("year");
  const decadeEl = document.getElementById("decade");
  const sortEl = document.getElementById("sort");
  const resetEl = document.getElementById("reset");

  function filteredGames() {
    const q = state.query.trim().toLowerCase();
    const list = games.filter((g) => {
      if (state.band !== "All" && bandOf(g.score) !== state.band) return false;
      if (state.finished !== "All" && g.finished !== state.finished) return false;
      if (state.year !== "All" && g.yearPlayed !== state.year) return false;
      if (state.decade !== "All" && !(g.yearReleased.length === 4 && String(Math.floor(Number(g.yearReleased) / 10) * 10) === state.decade)) return false;
      return !q || g.game.toLowerCase().includes(q);
    });
    const copy = list.slice();
    if (state.sort === "title") copy.sort((a, b) => a.game.localeCompare(b.game) || a.rank - b.rank);
    if (state.sort === "played") copy.sort((a, b) => compareDesc(a.yearPlayed, b.yearPlayed) || a.rank - b.rank);
    if (state.sort === "released") copy.sort((a, b) => compareDesc(a.yearReleased, b.yearReleased) || a.rank - b.rank);
    if (state.sort === "low") copy.sort((a, b) => b.rank - a.rank);
    return copy;
  }

  function renderTable() {
    const filtered = filteredGames();
    const active = state.query !== "" || state.band !== "All" || state.finished !== "All" || state.year !== "All" || state.decade !== "All";
    resetEl.hidden = !active;
    document.getElementById("showing").textContent =
      "Showing " + filtered.length + " of " + games.length + " games.";

    const wrap = document.getElementById("table-wrap");
    if (!filtered.length) {
      wrap.innerHTML = "";
      return;
    }

    wrap.innerHTML = `<table>
      <thead><tr>
        <th class="num">Rank</th><th>Game</th><th class="num">Score</th>
        <th>Finished</th><th class="num">Year played</th><th class="num">Year released</th>
      </tr></thead>
      <tbody>
        ${filtered.map((g) => `<tr>
          <td class="num">${g.rank}</td>
          <td>${escapeHtml(g.game)}</td>
          <td class="num">${dash(g.score)}</td>
          <td>${dash(g.finished)}</td>
          <td class="num">${dash(g.yearPlayed)}</td>
          <td class="num">${dash(g.yearReleased)}</td>
        </tr>`).join("")}
      </tbody>
    </table>`;
  }

  queryEl.addEventListener("input", () => { state.query = queryEl.value; renderTable(); });
  bandEl.addEventListener("change", () => { state.band = bandEl.value; renderTable(); });
  finishedEl.addEventListener("change", () => { state.finished = finishedEl.value; renderTable(); });
  yearEl.addEventListener("change", () => { state.year = yearEl.value; renderTable(); });
  decadeEl.addEventListener("change", () => { state.decade = decadeEl.value; renderTable(); });
  sortEl.addEventListener("change", () => { state.sort = sortEl.value; renderTable(); });
  resetEl.addEventListener("click", () => {
    state.query = "";
    state.band = "All";
    state.finished = "All";
    state.year = "All";
    state.decade = "All";
    queryEl.value = "";
    bandEl.value = "All";
    finishedEl.value = "All";
    yearEl.value = "All";
    decadeEl.value = "All";
    renderTable();
  });

  renderTable();
}

main();
