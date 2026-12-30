# SquarelyNick

Static website for [squarelynick.com](https://squarelynick.com). Nick is a gaming streamer starting in 2027 and working through a game backlog. The site is plain HTML, CSS, and JavaScript so it can be hosted for free on GitHub Pages.

## Pages

- `/` — landing page with Backlog and Rankings
- `/backlog/` — backlog tracker
- `/rankings/` — single-player game rankings

Game data lives in JSON so a nightly job can update the lists without touching the pages:

- `data/backlog.json`
- `data/rankings.json`

## Preview locally

From the repository root:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000/`, `http://localhost:8000/backlog/`, and `http://localhost:8000/rankings/`.

## Update the data files

Edit the JSON files and commit them to `main`. GitHub Pages will publish the new files. Keep titles, scores, and other values exactly as they appear in the source spreadsheets. Do not add a Comment column to the rankings file.

### `data/backlog.json`

```json
{
  "asOf": "December 29, 2026",
  "upNext": ["Exact Game Title"],
  "games": [
    {
      "title": "Exact Game Title",
      "platform": "Steam",
      "genre": "RPG",
      "hours": 12,
      "status": "Backlog",
      "verdict": "",
      "rating": "",
      "recommendation": ""
    }
  ]
}
```

| Field | Type | Notes |
| --- | --- | --- |
| `asOf` | string | Date shown under the progress metrics. |
| `upNext` | string[] | Exact `title` values, in queue order. Games with `status` `"Playing"` appear under Now playing. |
| `games` | object[] | Full backlog, in original list order. |
| `games[].title` | string | Exact game title. Used as the key for progress and Up next. |
| `games[].platform` | string | Store or service. Use `""` when unknown; the page shows a dash and filters it as `Not listed`. |
| `games[].genre` | string | Genre label. |
| `games[].hours` | number or `null` | Approximate hours. Use `null` when unknown. |
| `games[].status` | string | `"Backlog"`, `"Playing"`, `"Beaten"`, or `"Dropped"`. A game is cleared when it is Beaten or Dropped. |
| `games[].verdict` | string | `""`, `"Beaten"`, `"Dropped"`, or `"Not for me"`. `"Not for me"` games use status `"Dropped"` and verdict `"Not for me"`. |
| `games[].rating` | string | Rating text, or `""` if none yet. |
| `games[].recommendation` | string | Who should play it, or `""` if none yet. |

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
