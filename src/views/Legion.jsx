import React, { useState } from 'react'
import * as d3 from 'd3'
import { Panel, Seg, useTip, useWidth, RankBadge } from '../components/ui.jsx'
import { fmt, SRC, C, ord, rankClass } from '../util.js'

const ROWS = [
  ['epa_play', 'EPA / play allowed', fmt.epa], ['success', 'Success rate allowed', v => fmt.pct(v)], ['pass_epa', 'Pass EPA / play', fmt.epa], ['rush_epa', 'Rush EPA / play', fmt.epa],
  ['explosive_rate', 'Explosive play rate', v => fmt.pct(v)], ['ypa', 'Yards / pass att', v => fmt.num(v, 2)], ['ypc', 'Yards / carry', v => fmt.num(v, 2)],
  ['comp_pct', 'Completion % allowed', v => fmt.pct(v)], ['int_rate', 'INT rate', v => fmt.pct(v, 1)], ['sack_rate', 'Sack rate', v => fmt.pct(v)], ['hit_rate', 'QB hit + sack rate', v => fmt.pct(v)],
  ['takeaways_pg', 'Takeaways / game', v => fmt.num(v, 2)], ['third_conv', '3rd-down conv %', v => fmt.pct(v)], ['score_drive_rate', 'Drives ending in points', v => fmt.pct(v)], ['pts_allowed_pg', 'Points allowed / game', v => fmt.num(v, 1)],
]
const SCOL = { 2013: C.gold, 2014: '#c9a646', 2026: C.green, 2025: C.blue }

function Pace({ pace, seasons, nGames }) {
  const [ref, w] = useWidth(); const h = 320, m = { l: 50, r: 70, t: 16, b: 36 }; const tip = useTip()
  const all = seasons.flatMap(s => pace[s].slice(2))
  const x = d3.scaleLinear([1, 17], [m.l, w - m.r]); const y = d3.scaleLinear(d3.extent(all, d => d.cum), [h - m.b, m.t]).nice()
  const line = d3.line().x(d => x(d.g)).y(d => y(d.cum)).curve(d3.curveMonotoneX)
  return <div ref={ref} className="tip-host"><svg width={w} height={h} role="img" aria-label="Cumulative EPA per play by game, by season">
    {y.ticks(6).map(t => <g key={t}><line x1={m.l} x2={w - m.r} y1={y(t)} y2={y(t)} className="grid-l" /><text x={m.l - 6} y={y(t) + 4} textAnchor="end" className="axis-t">{fmt.epa2(t)}</text></g>)}
    <line x1={x(nGames)} x2={x(nGames)} y1={m.t} y2={h - m.b} stroke={C.green} strokeDasharray="3 3" opacity={.6} />
    <text x={x(nGames) + 4} y={m.t + 10} className="axis-t">2026 today</text>
    {d3.range(1, 18, 2).map(g => <text key={g} x={x(g)} y={h - m.b + 16} textAnchor="middle" className="axis-t">G{g}</text>)}
    <text x={(m.l + w) / 2} y={h - 2} textAnchor="middle" className="axis-l">games played (regular season) · lower = better</text>
    {seasons.map(s => { const pts = pace[s].slice(2).filter(d => d.g <= 17), last = pts[pts.length - 1], hl = s === 2013 || s === 2026
      return <g key={s} onMouseMove={e => tip.show(e, <><b>{s}</b><br />Season-to-date EPA/play after game {last.g}: {fmt.epa(last.cum)}</>)} onMouseLeave={tip.hide}>
        <path d={line(pts)} fill="none" stroke={SCOL[s] || '#5d7896'} strokeWidth={hl ? 3.5 : 1.5} opacity={hl ? 1 : .7} />
        <path d={line(pts)} fill="none" stroke="transparent" strokeWidth={10} />
        <text x={x(last.g) + 6} y={y(last.cum) + 4} className="axis-t" fill={SCOL[s] || '#8aa'} style={{ fill: SCOL[s] || '#8aa', fontWeight: hl ? 700 : 400 }}>{s}</text>
      </g> })}
  </svg>{tip.node}<p className="note">Cumulative EPA/play from game 3 on (the first two games are too noisy to plot).</p></div>
}

function Relative({ seasons }) {
  const [ref, w] = useWidth(); const h = 240, m = { l: 40, r: 10, t: 20, b: 40 }; const tip = useTip()
  const rows = seasons.map(s => ({ s: s.season, v: s.epa_play - s.league.epa_play, rk: s.rank.epa_play, rec: s.record }))
  const x = d3.scaleBand(rows.map(r => r.s), [m.l, w - m.r]).padding(.25)
  const ext = d3.max(rows, r => Math.abs(r.v)) * 1.2; const y = d3.scaleLinear([ext, -ext], [m.t, h - m.b])
  return <div ref={ref} className="tip-host"><svg width={w} height={h} role="img" aria-label="EPA per play relative to league average by season">
    <line x1={m.l} x2={w - m.r} y1={y(0)} y2={y(0)} className="ref" />
    {rows.map(r => <g key={r.s} onMouseMove={e => tip.show(e, <><b>{r.s}</b> ({r.rec})<br />{fmt.epa(r.v)} EPA/play vs league avg<br />Rank {ord(r.rk)}</>)} onMouseLeave={tip.hide}>
      <rect x={x(r.s)} width={x.bandwidth()} y={Math.min(y(0), y(r.v))} height={Math.abs(y(r.v) - y(0))} rx={4} fill={r.v < 0 ? (SCOL[r.s] || C.green) : C.coral} opacity={r.s === 2013 || r.s === 2026 ? 1 : .6} />
      <text x={x(r.s) + x.bandwidth() / 2} y={h - m.b + 16} textAnchor="middle" className="axis-t">{r.s}</text>
      <text x={x(r.s) + x.bandwidth() / 2} y={h - m.b + 30} textAnchor="middle" className="axis-t dim">{ord(r.rk)}</text>
      <text x={x(r.s) + x.bandwidth() / 2} y={r.v < 0 ? y(r.v) - 5 : y(r.v) + 13} textAnchor="middle" className="axis-t">{fmt.epa2(r.v)}</text>
    </g>)}
  </svg>{tip.node}<p className="note">Era-adjusted: each season's EPA/play allowed minus that season's league average (more negative = more dominant relative to its era). The rank under each bar is the EPA/play rank that season.</p></div>
}

export default function Legion({ data }) {
  const H = data.history, seasons = H.seasons
  const s13 = seasons.find(s => s.season === 2013), s26 = seasons.find(s => s.season === 2026)
  const [show, setShow] = useState('focus')
  const paceSeasons = show === 'focus' ? [2013, 2014, 2025, 2026] : seasons.map(s => s.season)
  const nGames = s26.games
  const wins13 = ROWS.filter(([k]) => s13.rank[k] < s26.rank[k]).length, wins26 = ROWS.filter(([k]) => s26.rank[k] < s13.rank[k]).length
  return <div className="view">
    <header className="view-h"><div className="kicker">History mode</div><h1>Legion of Boom <span className="vs">vs</span> 2026</h1>
      <p className="lede">The 2013 "Legion of Boom" Seahawks finished {ord(s13.rank.pts_allowed_pg)} in points allowed, {ord(s13.rank.takeaways)} in takeaways and {ord(s13.rank.epa_play)} in EPA/play, then won Super Bowl XLVIII. How does 2026 compare? We compare league <b>ranks</b> within each season, because raw numbers drift as offenses evolve. On the {ROWS.length} metrics below, 2013 ranks better on <b className="gold">{wins13}</b> and 2026 ranks better on <b className="green">{wins26}</b>. 2026 numbers cover {nGames} games.</p></header>
    <div className="tape">
      <div className="tape-h"><div className="t13">2013 <small>{s13.record} · Super Bowl XLVIII champions</small></div><div className="mid">League rank</div><div className="t26">2026 <small>{s26.record} through {nGames} games</small></div></div>
      {ROWS.map(([k, l, f]) => { const a = s13.rank[k], b = s26.rank[k]
        return <div className="tape-r" key={k}>
          <div className="side l"><span className="v">{f(s13[k])}</span><div className="bar"><i style={{ width: `${(33 - a) / 32 * 100}%`, background: a <= b ? C.gold : '#4d5f73' }} /></div><span className={`rank ${rankClass(a)}`}>{ord(a)}</span></div>
          <div className="mid">{l}</div>
          <div className="side r"><span className={`rank ${rankClass(b)}`}>{ord(b)}</span><div className="bar"><i style={{ width: `${(33 - b) / 32 * 100}%`, background: b <= a ? C.green : '#4d5f73' }} /></div><span className="v">{f(s26[k])}</span></div>
        </div> })}
    </div>
    <p className="source"><span className="src-tag">Source</span> {SRC.hist}; points: {SRC.sched}. Same formulas for every season (regular season only).</p>
    <div className="grid two">
      <Panel kicker="Era-adjusted" title="EPA/play vs league average, by season" source={SRC.hist}><Relative seasons={seasons} /></Panel>
      <Panel kicker="Pace" title="Season-to-date EPA/play, game by game" right={<Seg label="Seasons" value={show} onChange={setShow} options={[{ value: 'focus', label: 'Key seasons' }, { value: 'all', label: 'All' }]} />} source={SRC.hist}><Pace pace={H.pace} seasons={paceSeasons} nGames={nGames} /></Panel>
    </div>
    <Panel kicker="Every season in the dataset" title="Seattle defense by season (value · league rank)" source={[SRC.hist, SRC.sched]}>
      <div className="tbl-wrap"><table className="tbl hist"><thead><tr><th>Metric</th>{seasons.map(s => <th key={s.season} className={s.season === 2013 ? 'gold' : s.season === 2026 ? 'green' : ''}>{s.season}<small>{s.record}</small></th>)}</tr></thead>
        <tbody>{ROWS.map(([k, l, f]) => <tr key={k}><td>{l}</td>{seasons.map(s => <td key={s.season}>{f(s[k])} <RankBadge rank={s.rank[k]} label={s.rank[k]} /></td>)}</tr>)}</tbody></table></div>
    </Panel>
    <div className="grid two">
      <Panel kicker="2013 · full season" title="Legion of Boom leaders" source="nflverse player stats 2013 (stats_player_reg_2013)"><Leaders rows={H.lob_leaders} /></Panel>
      <Panel kicker={`2026 · ${nGames} games`} title="2026 leaders" source={SRC.stats}><Leaders rows={H.cur_leaders} /></Panel>
    </div>
  </div>
}
function Leaders({ rows }) {
  return <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Player</th><th>Pos</th><th>G</th><th>Tkl</th><th>Sck</th><th>INT</th><th>PD</th><th>FF</th><th>TD</th></tr></thead>
    <tbody>{rows.map(r => <tr key={r.name}><td><b>{r.name}</b></td><td>{r.pos}</td><td>{r.games}</td><td>{r.tackles}</td><td>{fmt.num(r.sacks, r.sacks % 1 ? 1 : 0)}</td><td>{r.ints}</td><td>{r.pd}</td><td>{r.ff}</td><td>{r.def_td}</td></tr>)}</tbody></table></div>
}
