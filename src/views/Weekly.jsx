import React, { useState } from 'react'
import * as d3 from 'd3'
import { Panel, Seg, useTip, useWidth } from '../components/ui.jsx'
import { fmt, SRC, TEAM_NAMES, C } from '../util.js'

const SERIES = {
  epa_play: { l: 'EPA / play allowed', f: fmt.epa2, lg: 'league_epa_week', lower: true },
  success: { l: 'Success rate allowed', f: v => fmt.pct(v, 0), lg: 'league_success_week', lower: true },
  pressure_rate: { l: 'Pressures / dropback', f: v => fmt.pct(v, 0) },
  explosives: { l: 'Explosive plays allowed', f: v => fmt.int(v), lower: true },
  takeaways: { l: 'Takeaways', f: v => fmt.int(v) },
  yards_allowed: { l: 'Yards allowed (scrimmage)', f: v => fmt.int(v), lower: true },
}

function Trend({ games, k }) {
  const [ref, w] = useWidth(); const h = 280, m = { l: 48, r: 16, t: 20, b: 44 }
  const tip = useTip(); const S = SERIES[k]
  const x = d3.scalePoint(games.map(g => g.week), [m.l + 20, w - m.r - 20])
  const vals = games.flatMap(g => [g[k], S.lg ? g[S.lg] : null]).filter(v => v != null)
  let dom = d3.extent(vals); const pad = (dom[1] - dom[0]) * .15 || 1; dom = [Math.min(0, dom[0] - pad), dom[1] + pad]
  if (k === 'epa_play') dom = [d3.min(vals) - pad, d3.max(vals) + pad]
  const y = d3.scaleLinear(dom, [h - m.b, m.t]).nice()
  const line = d3.line().x(g => x(g.week)).y(g => y(g[k])).curve(d3.curveMonotoneX)
  const lline = S.lg && d3.line().x(g => x(g.week)).y(g => y(g[S.lg])).curve(d3.curveMonotoneX)
  const bars = ['explosives', 'takeaways', 'yards_allowed'].includes(k)
  return <div ref={ref} className="tip-host"><svg width={w} height={h} role="img" aria-label={`${S.l} by week`}>
    {y.ticks(5).map(t => <g key={t}><line x1={m.l} x2={w - m.r} y1={y(t)} y2={y(t)} className="grid-l" /><text x={m.l - 6} y={y(t) + 4} textAnchor="end" className="axis-t">{S.f(t)}</text></g>)}
    {k === 'epa_play' && <line x1={m.l} x2={w - m.r} y1={y(0)} y2={y(0)} className="ref" />}
    {bars && games.map(g => <rect key={g.week} x={x(g.week) - 14} width={28} y={y(g[k])} height={Math.max(0, y(0) - y(g[k]))} rx={4} fill={g.result === 'W' ? C.green : C.grey} opacity={.85} />)}
    {lline && <path d={lline(games)} fill="none" stroke={C.grey} strokeDasharray="5 4" strokeWidth={1.5} />}
    {!bars && <path d={line(games)} fill="none" stroke={C.green} strokeWidth={3} />}
    {games.map(g => <g key={g.week} onMouseMove={e => tip.show(e, <><b>Week {g.week} {g.home ? 'vs' : '@'} {TEAM_NAMES[g.opp]}</b> — {g.result} {g.pf}-{g.pa}<br />{S.l}: <b>{S.f(g[k])}</b>{S.lg && <><br />League that week: {S.f(g[S.lg])}</>}</>)} onMouseLeave={tip.hide}>
      {!bars && <circle cx={x(g.week)} cy={y(g[k])} r={6} fill={g.result === 'W' ? C.green : C.navy} stroke={g.result === 'W' ? '#fff' : C.grey} strokeWidth={2} />}
      <rect x={x(g.week) - 18} y={m.t} width={36} height={h - m.b - m.t} fill="transparent" />
      <text x={x(g.week)} y={h - m.b + 16} textAnchor="middle" className="axis-t">{g.home ? '' : '@'}{g.opp}</text>
      <text x={x(g.week)} y={h - m.b + 30} textAnchor="middle" className="axis-t dim">W{g.week}</text>
    </g>)}
  </svg>{tip.node}
    <p className="note">{S.lower ? 'Lower is better for the defense. ' : ''}{S.lg ? 'Dashed line is the league-wide average in that week. ' : ''}Filled markers are Seattle wins.</p></div>
}

function OppAdj({ games }) {
  const [ref, w] = useWidth(); const h = 240, m = { l: 48, r: 16, t: 16, b: 40 }
  const tip = useTip()
  const x = d3.scaleBand(games.map(g => g.week), [m.l, w - m.r]).padding(.25)
  const ext = d3.max(games, g => Math.abs(g.epa_vs_opp_norm)) * 1.15
  const y = d3.scaleLinear([-ext, ext], [h - m.b, m.t])
  return <div ref={ref} className="tip-host"><svg width={w} height={h} role="img" aria-label="Opponent-adjusted EPA by game">
    <line x1={m.l} x2={w - m.r} y1={y(0)} y2={y(0)} className="ref" />
    <text x={m.l} y={m.t + 2} className="axis-t">↑ opponent did better than usual</text>
    <text x={m.l} y={h - m.b - 4} className="axis-t">↓ Seattle held them below their norm</text>
    {games.map(g => { const v = g.epa_vs_opp_norm; return <g key={g.week} onMouseMove={e => tip.show(e, <><b>{TEAM_NAMES[g.opp]} offense</b><br />vs SEA: {fmt.epa(g.epa_play)} EPA/play<br />vs everyone else: {fmt.epa(g.opp_off_epa_season)}<br />Difference: <b>{fmt.epa(v)}</b></>)} onMouseLeave={tip.hide}>
      <rect x={x(g.week)} width={x.bandwidth()} y={Math.min(y(0), y(v))} height={Math.abs(y(v) - y(0))} fill={v < 0 ? C.green : C.coral} rx={3} />
      <text x={x(g.week) + x.bandwidth() / 2} y={h - m.b + 16} textAnchor="middle" className="axis-t">{g.opp}</text>
    </g> })}
  </svg>{tip.node}</div>
}

export default function Weekly({ data }) {
  const games = data.weekly.filter(g => g.result)
  const upcoming = data.weekly.filter(g => !g.result)
  const [k, setK] = useState('epa_play')
  const adjAvg = d3.mean(games, g => g.epa_vs_opp_norm)
  return (
    <div className="view">
      <header className="view-h"><div className="kicker">Week by week</div><h1>Game log & trends</h1>
        <p className="lede">How the defense played each week, compared with the league that week and with what each offense does against everyone else. On average, opponents produced <b>{fmt.epa(adjAvg)}</b> EPA/play {adjAvg < 0 ? 'less' : 'more'} against Seattle than they did in their other games.</p></header>
      <Panel kicker="Trend" title={SERIES[k].l} right={<Seg label="Metric" value={k} onChange={setK} options={Object.entries(SERIES).map(([v, s]) => ({ value: v, label: s.l.split(' (')[0] }))} />} source={[SRC.pbp, k === 'pressure_rate' ? SRC.pfr : null, SRC.sched].filter(Boolean)}>
        <Trend games={games} k={k} />
      </Panel>
      <Panel kicker="Opponent-adjusted" title="Did they hold offenses below their usual level?" source={[SRC.pbp + ' — opponent baseline = that offense\'s EPA/play in all 2026 games not vs SEA']}>
        <OppAdj games={games} />
      </Panel>
      <Panel kicker="Box scores" title="Opponent game log" source={[SRC.pbp, SRC.pfr + ' (pressures)', SRC.sched]}>
        <div className="tbl-wrap"><table className="tbl log">
          <thead><tr><th>Wk</th><th>Opponent</th><th>Result</th><th>Opp QB</th><th>Plays</th><th>Yds</th><th>Pass/Rush yds</th><th>EPA/play</th><th>Success</th><th>Expl.</th><th>Sacks</th><th>Press.</th><th>TO</th><th>3rd dn</th><th></th></tr></thead>
          <tbody>{games.map(g => <tr key={g.week}>
            <td>{g.week}</td><td><b>{g.home ? 'vs' : '@'} {g.opp}</b> <small>{g.date}</small></td>
            <td><span className={`res ${g.result}`}>{g.result}</span> {g.pf}-{g.pa}</td><td>{g.opp_qb}</td>
            <td>{g.plays}</td><td>{g.yards_allowed}</td><td>{g.pass_yards}/{g.rush_yards}</td>
            <td style={{ color: g.epa_play < 0 ? C.green : C.coral }}>{fmt.epa(g.epa_play)}</td><td>{fmt.pct(g.success, 0)}</td><td>{g.explosives}</td>
            <td>{g.sacks}</td><td>{fmt.int(g.pressures)}</td><td>{g.takeaways}</td><td>{g.third_conv}/{g.third_att}</td>
            <td><a href={`#/plays?opp=${g.opp}&week=${g.week}`} className="link">Plays →</a></td>
          </tr>)}</tbody></table></div>
        {upcoming.length > 0 && <p className="note">Up next: {upcoming.slice(0, 3).map(g => `Wk ${g.week} ${g.home ? 'vs' : '@'} ${g.opp} (${g.date})`).join(' · ')}</p>}
      </Panel>
    </div>
  )
}
