import React from 'react'
import * as d3 from 'd3'
import { Panel, useTip, useWidth } from '../components/ui.jsx'
import { fmt, SRC, C, TEAM_NAMES, ord } from '../util.js'

function Paired({ rows, label, keyF, valK = 'epa', f = fmt.epa2, lower = true }) {
  const [ref, w] = useWidth(); const tip = useTip()
  const h = 60 + rows.length * 46, m = { l: 140, r: 70 }
  const vals = rows.flatMap(r => [r.sea?.[valK], r.lg?.[valK]]).filter(v => v != null)
  const ext = Math.max(Math.abs(d3.min(vals)), Math.abs(d3.max(vals))) * 1.1
  const x = d3.scaleLinear(valK === 'epa' ? [-ext, ext] : [0, d3.max(vals) * 1.1], [m.l, w - m.r])
  const z = x(valK === 'epa' ? 0 : 0)
  return <div ref={ref} className="tip-host"><svg width={w} height={h} role="img" aria-label={label}>
    <line x1={z} x2={z} y1={10} y2={h - 30} className="ref" />
    {rows.map((r, i) => { const y = 20 + i * 46
      return <g key={i} onMouseMove={e => tip.show(e, <><b>{r.label}</b><br />Seattle: {f(r.sea?.[valK])} on {r.sea?.n ?? 0} plays<br />League: {f(r.lg?.[valK])} on {r.lg?.n?.toLocaleString()} plays</>)} onMouseLeave={tip.hide}>
        <text x={m.l - 10} y={y + 16} textAnchor="end" className="lab">{r.label}</text>
        {r.sea && <rect x={Math.min(z, x(r.sea[valK]))} y={y} width={Math.abs(x(r.sea[valK]) - z)} height={16} rx={3} fill={(lower ? r.sea[valK] < r.lg?.[valK] : r.sea[valK] > r.lg?.[valK]) ? C.green : C.coral} />}
        {r.lg && <rect x={Math.min(z, x(r.lg[valK]))} y={y + 19} width={Math.abs(x(r.lg[valK]) - z)} height={9} rx={2} fill={C.grey} opacity={.6} />}
        {r.sea && <text x={Math.max(z, x(r.sea[valK])) + 6} y={y + 13} className="axis-t">{f(r.sea[valK])} <tspan className="dim">n={r.sea.n}</tspan></text>}
      </g> })}
    <text x={10} y={h - 8} className="axis-t">Thick bar = Seattle · grey = league{valK === 'epa' ? ' · left = good for defense' : ''}</text>
  </svg>{tip.node}</div>
}

function PressureBlitz({ teams }) {
  const [ref, w] = useWidth(); const h = Math.min(400, w * .7), m = { l: 50, r: 14, t: 14, b: 40 }; const tip = useTip()
  const x = d3.scaleLinear(d3.extent(teams, t => t.blitz_rate), [m.l, w - m.r]).nice()
  const y = d3.scaleLinear(d3.extent(teams, t => t.pressure_rate), [h - m.b, m.t]).nice()
  const mx = d3.mean(teams, t => t.blitz_rate), my = d3.mean(teams, t => t.pressure_rate)
  return <div ref={ref} className="tip-host"><svg width={w} height={h} role="img" aria-label="Pressure rate vs blitz rate for 32 defenses">
    <rect x={m.l} y={m.t} width={x(mx) - m.l} height={y(my) - m.t} fill={C.green} opacity={.07} />
    <text x={m.l + 6} y={m.t + 16} className="quad">Pressure without blitzing</text>
    <line x1={x(mx)} x2={x(mx)} y1={m.t} y2={h - m.b} className="ref" /><line x1={m.l} x2={w - m.r} y1={y(my)} y2={y(my)} className="ref" />
    {x.ticks(5).map(t => <text key={t} x={x(t)} y={h - m.b + 16} textAnchor="middle" className="axis-t">{fmt.pct(t, 0)}</text>)}
    {y.ticks(5).map(t => <text key={t} x={m.l - 6} y={y(t) + 4} textAnchor="end" className="axis-t">{fmt.pct(t, 0)}</text>)}
    <text x={(m.l + w) / 2} y={h - 4} textAnchor="middle" className="axis-l">Blitz rate on dropbacks (FTN)</text>
    <text transform={`translate(12,${h / 2}) rotate(-90)`} textAnchor="middle" className="axis-l">Pressures per dropback (PFR)</text>
    {teams.map(t => { const s = t.team === 'SEA'; return <g key={t.team} transform={`translate(${x(t.blitz_rate)},${y(t.pressure_rate)})`} onMouseMove={e => tip.show(e, <><b>{TEAM_NAMES[t.team]}</b><br />Blitz rate {fmt.pct(t.blitz_rate)}<br />Pressure rate {fmt.pct(t.pressure_rate)} ({ord(t.rank.pressure_rate)})<br />Avg pass rushers {fmt.num(t.avg_rushers, 2)}</>)} onMouseLeave={tip.hide}>
      <circle r={s ? 15 : 11} fill={s ? C.green : '#1d4370'} stroke={s ? '#fff' : '#3a6597'} strokeWidth={s ? 2 : 1} /><text y={3.5} textAnchor="middle" className={s ? 'team-t sea' : 'team-t'}>{t.team}</text></g> })}
  </svg>{tip.node}</div>
}

function RushBoard({ players }) {
  const ps = players.filter(p => (p.pressures || 0) >= 3).sort((a, b) => b.pressures - a.pressures).slice(0, 10)
  const [ref, w] = useWidth(); const m = { l: 190, r: 40 }; const max = d3.max(ps, p => p.pressures) || 1
  const x = d3.scaleLinear([0, max], [m.l, w - m.r])
  return <div ref={ref}><svg width={w} height={ps.length * 30 + 30} role="img" aria-label="Pressure leaders">
    {ps.map((p, i) => { const y = 10 + i * 30, sk = Math.min(p.sacks || 0, p.pressures), hits = Math.max(0, Math.min((p.qb_hits || 0), p.pressures - sk))
      return <g key={p.id}><text x={m.l - 8} y={y + 14} textAnchor="end" className="lab">{p.name} <tspan className="dim">{p.pos}</tspan></text>
        <rect x={m.l} y={y} width={x(p.pressures) - m.l} height={20} rx={3} fill="#24507f" />
        <rect x={m.l} y={y} width={x(sk) - m.l} height={20} rx={3} fill={C.green} />
        <text x={x(p.pressures) + 6} y={y + 14} className="axis-t">{p.pressures}</text></g> })}
  </svg><p className="note"><i className="sw" style={{ background: C.green }} /> sacks <i className="sw" style={{ background: '#24507f' }} /> total pressures (hurries + hits + sacks, PFR charting)</p></div>
}

export default function Blitz({ data }) {
  const b = data.blitz, s = data.team.sea
  const pair = (k, lab) => b.sea[k].map(r => ({ label: lab(r), sea: r, lg: b.league[k].find(l => JSON.stringify(Object.values(l)[0]) === JSON.stringify(Object.values(r)[0])) }))
  const blitzRows = pair('by_blitz', r => r.blitz ? 'Blitz' : 'No blitz')
  const rushRows = pair('by_rushers', r => `${r.rushers}${r.rushers === 7 ? '+' : r.rushers === 3 ? ' or fewer' : ''} rushers`)
  const paRows = pair('by_play_action', r => r.is_play_action ? 'Play action' : 'No play action')
  const scRows = pair('by_screen', r => r.is_screen_pass ? 'Screen' : 'Non-screen')
  const boxRows = pair('by_box', r => `${r.box}${r.box === 8 ? '+' : r.box === 5 ? ' or fewer' : ''} in box`)
  const nb = blitzRows.find(r => r.label === 'No blitz')?.sea, bz = blitzRows.find(r => r.label === 'Blitz')?.sea
  return <div className="view">
    <header className="view-h"><div className="kicker">Scheme</div><h1>Pressure lab</h1>
      <p className="lede">Seattle ranks <b>{ord(s.rank.pressure_rate)}</b> in pressures per dropback but only blitzes on <b>{fmt.pct(s.blitz_rate, 0)}</b> of dropbacks ({ord(33 - s.rank.blitz_rate)} lowest rate). They send an average of {fmt.num(s.avg_rushers, 2)} rushers. When they do bring extra help, opponents average <b>{fmt.epa(bz?.epa)}</b> EPA per dropback, compared with {fmt.epa(nb?.epa)} with a standard rush. The charting comes from FTN Data and Pro Football Reference via nflverse.</p></header>
    <Panel kicker="All 32 defenses" title="Pressure rate vs blitz rate" source={[SRC.pfr + ' (pressures)', SRC.ftn + ' (blitzers per dropback)']}><PressureBlitz teams={data.team.teams} /></Panel>
    <div className="grid two">
      <Panel kicker="EPA per dropback" title="Blitz vs standard rush" source={SRC.ftn + ' joined to ' + SRC.pbp}><Paired rows={blitzRows} label="EPA by blitz" /><Paired rows={rushRows} label="EPA by number of pass rushers" /></Panel>
      <Panel kicker="Who gets home" title="Pressure leaders" source={SRC.pfr}><RushBoard players={data.players} /></Panel>
    </div>
    <div className="grid two">
      <Panel kicker="Offensive tactics" title="Play action & screens (EPA per dropback)" source={SRC.ftn + ' joined to ' + SRC.pbp}><Paired rows={paRows} label="Play action" /><Paired rows={scRows} label="Screens" /></Panel>
      <Panel kicker="Run defense" title="EPA per carry by defenders in the box" source={SRC.ftn + ' joined to ' + SRC.pbp}><Paired rows={boxRows} label="Box count" />
        <p className="note">Turnover luck check: FTN charted <b>{b.sea.int_worthy}</b> interception-worthy throws against Seattle on {b.sea.dropbacks} charted dropbacks ({fmt.pct(b.sea.int_worthy / b.sea.dropbacks, 1)}). Seattle has <b>{b.sea.ints}</b> interceptions on those dropbacks. The rest of the league: {b.league.int_worthy.toLocaleString()} interception-worthy throws ({fmt.pct(b.league.int_worthy / b.league.dropbacks, 1)}) and {b.league.ints} interceptions.</p></Panel>
    </div>
  </div>
}
