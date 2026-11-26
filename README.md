# SEA·D: 2026 Seahawks Defense Data Explorer

An open-source interactive explorer of the **2026 Seattle Seahawks defense**. It covers every snap, every opponent drive, all 32 defenses for league-rank context, and a Legion of Boom comparison. All of it is built from public, reproducible [nflverse](https://github.com/nflverse/nflverse-data) data.

**Live site:** https://seahawks-defense-explorer.vercel.app · **License:** MIT

![The Drive Graveyard](docs/screenshots/00-claim-drive-graveyard.png)

## Features

| View | What it shows |
|---|---|
| **Overview** | Hero summary and KPI tiles with league ranks: EPA/play allowed, success rate, explosive-play rate, scoring-drive rate, pressure rate, sacks, takeaways and 3rd-down %. Also includes auto-generated insights computed from the data, a 1st-to-32nd **rank ladder** for 18 metrics, and a pass-vs-run EPA scatter of all 32 defenses. |
| **Drive Graveyard** *(signature)* | Every opponent possession drawn as an arc from its start spot to where it ended, colored by result (punt, turnover, downs, FG, TD) and stacked as markers on a football field. You can switch to a game-by-game strip view. Also includes a "where drives die" histogram and a starting-field-position vs outcome table. |
| **Game Log** | Week-by-week trends (EPA, success, pressure rate, explosives, takeaways, yards) against the league average that week. An **opponent-adjusted** chart shows each offense's EPA vs Seattle minus its EPA vs everyone else. The full box-score log links straight into the play explorer. |
| **Players** | Cards for every defender with 30+ snaps: snap share, tackles, sacks, pressures (with an NFL percentile), missed-tackle %, coverage targets, yards and passer rating allowed, and weekly sparklines. Each card opens a weekly usage chart, and a sortable table covers the full roster. |
| **Play Explorer** | Filter all ~600 defensive snaps by opponent, down, distance, field zone, quarter, play type and outcome. Results are compared live with **every other NFL defense in identical situations**. Includes a field-position x yards-gained scatter and the play-by-play text. |
| **Heatmaps** | Pass defense by depth x direction (EPA, vs league, completion %, target share), success rate by field zone x down, and run defense gap by gap. |
| **Pressure Lab** | Pressure rate vs blitz rate for all 32 teams, EPA by number of rushers and by blitz/no blitz, play action, screens and box count (FTN charting), pressure leaders, and an interception-worthy-throws luck check. |
| **LOB vs 2026** | A tale-of-the-tape of 2013 vs 2026 league ranks on 15 metrics, era-adjusted EPA for every Seahawks season 2013–2026, a game-by-game pace chart, a season-by-season table, and 2013 vs 2026 leaders. |
| **Sources & Method** | Every dataset with a direct link, the definition of every metric, known gaps, last-updated stamps and refresh instructions. |

Every chart carries its own source line. The site is fully static, responsive and keyboard accessible (skip link, focus rings, `aria-pressed` toggles, `role="img"` labels on charts). It uses Seahawks colors (navy `#002244`, action green `#69BE28`, wolf grey `#A5ACAF`) and no team logos.

## Data sources

All data comes from [nflverse-data releases](https://github.com/nflverse/nflverse-data/releases):

| Dataset | File | Used for |
|---|---|---|
| nflverse play-by-play (nflfastR) | `pbp/play_by_play_2026.parquet` | EPA, success, explosives, sacks, takeaways, drives, play explorer, heatmaps |
| nflverse player stats | `stats_player/stats_player_week_2026.parquet` | tackles, TFL, sacks, QB hits, INTs, PDs, FF |
| PFR advanced defense | `pfr_advstats/advstats_week_def_2026.parquet` | pressures, hurries, blitzes, missed tackles, coverage |
| PFR snap counts | `snap_counts/snap_counts_2026.parquet` | snaps and snap share |
| FTN Data charting (CC-BY-SA 4.0) | `ftn_charting/ftn_charting_2026.parquet` | pass rushers, blitzers, box count, play action, screens, INT-worthy throws |
| nflverse rosters | `rosters/roster_2026.parquet` | positions, jerseys, ID mapping |
| nflverse schedules | `schedules/games.csv` | results, points allowed |
| historical play-by-play | `pbp/play_by_play_2013…2025.parquet`, `stats_player/stats_player_reg_2013.parquet` | Legion of Boom comparison |

Credits: nflfastR (Sebastian Carl & Ben Baldwin), nflverse schedules (Lee Sharpe), Pro Football Reference, FTN Data.

**Not used / not available for 2026:** NFL Next Gen Stats and nflverse participation (personnel and coverage shells) are not published for 2026 in nflverse, so those features are deliberately left out instead of approximated.

## Refresh the data

```bash
pip install pandas pyarrow
python pipeline/build_data.py --refresh   # re-downloads current-season files, rebuilds public/data/*.json
npm install
npm run dev      # local dev server
npm run build    # static site in dist/
```

The pipeline downloads into `pipeline/raw/` (git-ignored), computes every metric for all 32 teams with the same formulas, and writes compact JSON to `public/data/`, which is committed so the site deploys with no build-time data step. The last-updated date shown in the footer and on the Sources page comes from `meta.json`.

## Methodology (short version)

- **Defensive play** = regular-season snap with `pass == 1 | rush == 1` and non-missing EPA (sacks and scrambles are dropbacks; kneels, spikes and special teams are excluded).
- **Explosive** = 20+ yd pass play or 10+ yd run. **Success** = positive EPA.
- **Pressure rate** = PFR player-credited pressures / dropbacks faced (computed the same way for all teams).
- **Blitz rate** = FTN dropbacks with 1+ blitzer. **Ranks:** 1 = best of 32.
- **Opponent-adjusted EPA** = EPA/play vs SEA minus that offense's EPA/play in its other 2026 games.
- The full definitions are on the in-app **Sources & Method** page.

## Screenshots

| | |
|---|---|
| ![Overview](docs/screenshots/01-overview.png) | ![Game log](docs/screenshots/03-weekly.png) |
| ![Players](docs/screenshots/04-players.png) | ![Play explorer](docs/screenshots/05-plays.png) |
| ![Heatmaps](docs/screenshots/06-heatmaps.png) | ![Pressure lab](docs/screenshots/07-blitz.png) |
| ![Legion of Boom vs 2026](docs/screenshots/08-legion.png) | ![Mobile](docs/screenshots/11-mobile-overview.png) |

## Stack

Vite + React 18 + D3 (hand-built SVG charts), plain CSS, Python/pandas pipeline. No backend, and the gzipped JS is about 85 KB.

## Disclaimer

Unofficial fan project, not affiliated with or endorsed by the NFL or the Seattle Seahawks. Team names are used descriptively. Code is MIT licensed, and data remains under its sources' licenses (FTN charting: CC-BY-SA 4.0).
