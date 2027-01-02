# SquarelyNick

Static website for [squarelynick.com](https://squarelynick.com). Nick is a gaming streamer working through a game backlog. The site is plain HTML, CSS, and JavaScript so it can be hosted for free on GitHub Pages.

## Pages

- `/` — landing page with Backlog and Rankings
- `/backlog/` — backlog tracker
- `/wheel/` — spin a wheel of random Backlog games to pick the next one
- `/rankings/` — single-player game rankings
- `/bar/` — OBS browser-source overlay for the current game and remaining backlog count

Game data lives in JSON so a nightly job can update the lists without touching the pages:

- `data/backlog.json`
- `data/series.json`
- `data/replay.json`
- `data/rankings.json`

## Preview locally

From the repository root:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000/`, `http://localhost:8000/backlog/`, `http://localhost:8000/wheel/`, `http://localhost:8000/rankings/`, and `http://localhost:8000/bar/?obs=1`.

The wheel page builds a candidate pool from `data/backlog.json` and `data/series.json`. Replay games are never candidates. A blank, empty, or whitespace-only `platform` means the game is not owned yet, so it is never a wheel candidate. Games that are not in any series are candidates when their status is exactly `Backlog` and they have a platform. For each series, the wheel looks up titles in listed order, ignoring titles that are missing from the backlog, and matching case-insensitively after trimming whitespace. It finds the first game whose status is not `Beaten` and not `Dropped`. If that game is `Backlog` and has a platform, it is the series' only candidate. If it is `Playing` or has a blank platform, the series contributes nothing and the wheel does not skip ahead to a later game. A series therefore appears at most once, and only as the next game in that series. Use `?count=N` to change how many slices appear (default 6, clamped to 2–12). Add `?obs=1` for a transparent overlay with the header hidden, which is meant as an OBS browser source.

The stream bar at `/bar/` is an OBS browser source. Use `https://squarelynick.com/bar/?obs=1` and set the browser source size to **540×72**. `?obs=1` makes the page background transparent. The bar reads `data/backlog.json`, shows the first game whose status is Playing, and shows how many games are still Backlog or Playing. If no game is Playing, it shows the remaining count instead. The page is not linked from site navigation.

## Update the data files

Edit the JSON files and commit them to `main`. GitHub Pages will publish the new files. Keep titles, scores, and other values exactly as they appear in the source spreadsheets. Do not add a Comment column to the rankings file.

### `data/backlog.json`

```json
{
  "asOf": "December 29, 2026",
  "justFinished": "Exact Game Title",
  "games": [
    {
      "title": "Exact Game Title",
      "platform": "Steam",
      "genre": "RPG",
      "hours": 12,
      "status": "Backlog",
      "rating": ""
    }
  ]
}
```

| Field | Type | Notes |
| --- | --- | --- |
| `asOf` | string | Date shown under the progress metrics as Last updated. |
| `justFinished` | string or `null` | Exact `title` of the spreadsheet game whose Status is `Just beaten`, or `null` when no game has that status. The Just finished card looks up this title in `games` for platform and rating. |
| `games` | object[] | Full backlog, in original list order. Finished games stay on the list with status `"Beaten"` or `"Dropped"` until they are removed. |
| `games[].title` | string | Exact game title. Used as the key for progress and Just finished. Games with `status` `"Playing"` appear under Now playing. |
| `games[].platform` | string | Store or service. Use `""` when unknown or not owned yet; the page shows a dash and filters it as `Not listed`. A blank platform keeps the game off the wheel. |
| `games[].genre` | string | Genre label. |
| `games[].hours` | number or `null` | Approximate hours. Use `null` when unknown. |
| `games[].status` | string | `"Backlog"`, `"Playing"`, `"Beaten"`, or `"Dropped"`. A game is unfinished while it is Backlog or Playing. A game is cleared when it is Beaten or Dropped, including games that were not a good fit. Never store `"Just beaten"` in this field. |
| `games[].rating` | string | Rating text, or `""` if none yet. |

Spreadsheet Status mapping for the nightly job:

- Spreadsheet `Just beaten` → set top-level `justFinished` to that game's exact title, and store that game's `games[].status` as `"Beaten"`. Counters, the Cleared tab, and other Beaten logic then keep working.
- If no spreadsheet row has Status `Just beaten`, set `justFinished` to `null`.
- Spreadsheet `Backlog`, `Playing`, `Beaten`, and `Dropped` copy through to `games[].status` unchanged.
- At most one game should be `Just beaten`. If more than one appears, use the last one in sheet order for `justFinished` and store every such game as `"Beaten"`.

### `data/series.json`

```json
{
  "series": [
    {
      "name": "Resident Evil",
      "games": ["Resident Evil 1", "Resident Evil 2"]
    }
  ]
}
```

| Field | Type | Notes |
| --- | --- | --- |
| `series` | object[] | Ordered series used only by the wheel page. |
| `series[].name` | string | Series label. |
| `series[].games` | string[] | Exact backlog `title` values, in play order. Matching is case-insensitive and whitespace-trimmed. Titles that are not in `data/backlog.json` are ignored. |

The wheel uses this file so a series can contribute at most one slice: the first unfinished game in that series, and only while that game is still `Backlog` and has a platform. If that next game is `Playing` or has a blank platform, the series contributes nothing. Later games in the same series stay off the wheel until earlier ones are `Beaten` or `Dropped`.

### `data/replay.json`

```json
{
  "asOf": "December 31, 2026",
  "games": [
    {
      "title": "Exact Game Title",
      "platform": "Steam"
    }
  ]
}
```

| Field | Type | Notes |
| --- | --- | --- |
| `asOf` | string | Date for the replay list. |
| `games` | object[] | Replay list in original order. These games are separate from the backlog. |
| `games[].title` | string | Exact game title. |
| `games[].platform` | string | Store or service. Use `""` when unknown; the Replay tab shows a dash. |

The Replay tab on `/backlog/` lists these games with Game and Platform. Replay games do not count toward On the backlog, Cleared, or Hours left, and they never appear on the wheel.

### `data/rankings.json`

```json
{
  "games": [
    {
      "game": "Exact Game Title",
      "yearPlayed": "2002",
      "yearReleased": "2002",
      "finished": "Yes",
      "score": "10.0"
    }
  ]
}
```

| Field | Type | Notes |
| --- | --- | --- |
| `games` | object[] | Ranked list in sheet order, highest rank first. Rank is the 1-based position in this array. |
| `games[].game` | string | Game title. |
| `games[].yearPlayed` | string | Four-digit year, or `""` if unknown. |
| `games[].yearReleased` | string | Four-digit year, or `""` if unknown. |
| `games[].finished` | string | `"Yes"` or `"No"`. |
| `games[].score` | string | Score text such as `"10.0"`. Keep one decimal place. |

## GitHub Pages and Hover DNS

This repository is meant to be served from the `main` branch root. No build step or GitHub Actions workflow is required.

1. Merge the site into `main`.
2. On GitHub, open **Settings → Pages**.
3. Set **Source** to **Deploy from a branch**.
4. Set the branch to `main` and the folder to `/ (root)`, then save.
5. Under **Custom domain**, enter `squarelynick.com` and save. The repo already includes a `CNAME` file with that domain.
6. At Hover, set DNS for `squarelynick.com`:
   - Four **A** records for the apex (`@` / `squarelynick.com`):
     - `185.199.108.153`
     - `185.199.109.153`
     - `185.199.110.153`
     - `185.199.111.153`
   - A **CNAME** record for `www` pointing to `squarelynick.github.io`
7. Remove any leftover Hover parking, URL-forward, or default A records that would conflict with those values.
8. After DNS resolves, return to **Settings → Pages** and enable **Enforce HTTPS**. That option can take up to 24 hours to become available.

Until the custom domain is connected, GitHub Pages will also serve the project at `https://squarelynick.github.io/squarelynick-site/`. The pages use root-relative paths (`/backlog/`, `/data/backlog.json`), which match `squarelynick.com`.
