import React from 'react'
import { Panel } from '../components/ui.jsx'

const DEFS = [
  ['Defensive play', 'Any regular-season snap where the opponent had the ball and the nflfastR flags pass == 1 or rush == 1 (sacks and scrambles count as dropbacks) and EPA is not missing. Kneels, spikes and special teams are excluded.'],
  ['EPA / play allowed', 'Mean nflfastR Expected Points Added on those plays, from the offense\'s view. Negative is good for the defense.'],
  ['Success rate allowed', 'Share of plays with positive EPA (nflfastR success flag).'],
  ['Explosive play', 'Pass play gaining 20+ yards or designed run gaining 10+ yards.'],
  ['Sack rate / QB hit rate', 'Sacks (or sacks + QB hits) per dropback (qb_dropback == 1).'],
  ['Pressure rate', 'Sum of Pro Football Reference charted pressures (hurries + QB hits + sacks) credited to each defense\'s players, divided by that defense\'s dropbacks faced. Because pressures are credited per player, one play can count twice, so treat this as a relative measure. It is computed the same way for all 32 teams.'],
  ['Blitz rate', 'Share of charted dropbacks where FTN Data recorded at least one blitzer. FTN values outside 0–11 are treated as missing.'],
  ['Takeaways', 'Interceptions plus lost fumbles on non-special-teams plays with the opponent on offense.'],
  ['Drive outcomes', 'nflfastR fixed_drive_result per opponent possession. "Drives ending in points" = Touchdown or Field goal. Drives where the defense scored are labeled "Defensive TD". End spot in the Drive Graveyard = spot of the last scrimmage play plus yards gained (end zone for TDs).'],
  ['Red-zone TD %', 'Of opponent drives that ran at least one play inside Seattle\'s 20, the share ending in a touchdown.'],
  ['Opponent-adjusted EPA', 'Seattle\'s EPA/play allowed in a game minus that opponent\'s EPA/play in all its other 2026 games.'],
  ['Missed-tackle rate', 'PFR missed tackles / (combined tackles + missed tackles).'],
  ['Coverage stats', 'PFR targets, completions, yards, TDs and INTs when the player was the charted defender. Passer rating allowed is computed from season totals using the NFL formula.'],
  ['Snap share', 'Player defensive snaps / Seattle team defensive snaps (PFR snap counts).'],
  ['League ranks', '1 = best defense, among all 32 teams for that season. For "lower is better" stats (EPA, success, yards, conversion %, points), the lowest value ranks 1st. Ties share the better rank.'],
  ['Same-situation baseline', 'Play explorer compares Seattle with every other defense on plays with the same down, distance bucket, field zone, quarter and run/dropback filter.'],
]

export default function Sources({ data }) {
  const m = data.meta
  return <div className="view">
    <header className="view-h"><div className="kicker">Transparency</div><h1>Sources & methodology</h1>
      <p className="lede">Every number on this site comes from public, reproducible data. Nothing is entered by hand. A single Python script (<code>pipeline/build_data.py</code>) downloads the files below from the <a href="https://github.com/nflverse/nflverse-data/releases" target="_blank" rel="noreferrer">nflverse-data releases</a>, computes every metric with the same formulas for all 32 teams and writes the static JSON this site reads.</p></header>
    <Panel kicker="Freshness" title="Last updated">
      <ul className="facts"><li>Play-by-play through <b>{m.pbp_through}</b> (NFL week {m.pbp_week_max}); Seattle has played <b>{m.sea_games}</b> games ({m.record}).</li><li>Data build: <b>{m.built_at}</b></li>{m.ftn_pulled && <li>FTN charting pulled: {m.ftn_pulled}</li>}<li>Regular season only.{(() => { const wks = data.weekly.map(w => w.week); const bye = []; for (let i = 1; i < Math.max(...wks); i++) if (!wks.includes(i)) bye.push(i); return bye.length ? ` Seattle's bye: week ${bye.join(', ')}.` : '' })()}</li></ul>
    </Panel>
    <Panel kicker="Data" title="Sources">
      <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Dataset</th><th>File</th><th>Used for</th></tr></thead>
        <tbody>{m.sources.map(s => <tr key={s.name}><td><b>{s.name}</b></td><td><a href={s.url} target="_blank" rel="noreferrer"><code>{s.file}</code></a></td><td>{s.used}</td></tr>)}</tbody></table></div>
      <p className="note">Credits: <a href="https://github.com/nflverse" target="_blank" rel="noreferrer">nflverse</a> (nflfastR by Sebastian Carl & Ben Baldwin; schedules by Lee Sharpe), <a href="https://www.pro-football-reference.com/" target="_blank" rel="noreferrer">Pro Football Reference</a> (advanced defense & snap counts), <a href="https://ftndata.com/" target="_blank" rel="noreferrer">FTN Data</a> (charting, CC-BY-SA 4.0). EPA comes from the nflfastR expected points model.</p>
    </Panel>
    <Panel kicker="Definitions" title="How each metric is computed">
      <dl className="defs">{DEFS.map(([k, v]) => <React.Fragment key={k}><dt>{k}</dt><dd>{v}</dd></React.Fragment>)}</dl>
    </Panel>
    <Panel kicker="Limits" title="Known gaps & caveats">
      <ul className="facts">
        <li>Next Gen Stats and nflverse participation (per-play personnel and coverage shells) have not been published for 2026, so this site has no separation, coverage-shell or personnel views.</li>
        <li>Pressures and coverage assignments come from PFR's human charting and are subjective. Missed-tackle and coverage numbers can differ from other charting services such as PFF.</li>
        <li>Ten games is a small sample. Situational splits in the play explorer can rest on a handful of plays, and the explorer warns when n &lt; 15.</li>
        <li>Historical seasons use the same formulas, but league scoring environments change, which is why the Legion of Boom comparison uses ranks and era-adjusted EPA.</li>
      </ul>
    </Panel>
    <Panel kicker="Reproduce it" title="Refresh the data yourself">
      <pre className="code">{`git clone https://github.com/webski101/seahawks-defense-explorer
cd seahawks-defense-explorer
pip install pandas pyarrow
python pipeline/build_data.py --refresh   # re-downloads 2026 files, rebuilds public/data/*.json
npm install && npm run build`}</pre>
      <p className="note">Unofficial fan project, not affiliated with or endorsed by the NFL or the Seattle Seahawks. It uses no team logos or trademarks beyond names used descriptively. The code is MIT licensed, and data licenses follow their sources.</p>
    </Panel>
  </div>
}
