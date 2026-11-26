import React, { useMemo, useState, useEffect } from 'react'
import * as d3 from 'd3'
import { Panel, Seg, useTip, useWidth } from '../components/ui.jsx'
import { fmt, SRC, C, epaColor, zoneOf, distOf, ZONES, DISTS, TEAM_NAMES } from '../util.js'

const readQuery = () => Object.fromEntries(new URLSearchParams(window.location.hash.split('?')[1] || ''))
const OUTCOMES = { all: 'All plays', win: 'Defense won (EPA<0)', loss: 'Offense won (success)', expl: 'Explosives allowed', to: 'Takeaways', sack: 'Sacks' }

function Multi({ label, options, value, onChange }) {
  const toggle = o => onChange(value.includes(o) ? value.filter(v => v !== o) : [...value, o])
  return <div className="multi"><span className="multi-l">{label}</span><div className="seg">
    <button className={value.length === 0 ? 'on' : ''} onClick={() => onChange([])} aria-pressed={value.length === 0}>Any</button>
    {options.map(o => { const v = typeof o === 'object' ? o.value : o, l = typeof o === 'object' ? o.label : o; return <button key={v} className={value.includes(v) ? 'on' : ''} aria-pressed={value.includes(v)} onClick={() => toggle(v)}>{l}</button> })}
  </div></div>
}

export default function Explorer({ data }) {
  const q = readQuery()
  const [opp, setOpp] = useState(q.opp || 'ALL')
  const [downs, setDowns] = useState([]); const [dists, setDists] = useState([]); const [zones, setZones] = useState([])
  const [qtrs, setQtrs] = useState([]); const [types, setTypes] = useState([]); const [outcome, setOutcome] = useState('all')
  const [page, setPage] = useState(40)
  const tip = useTip(); const [ref, w] = useWidth()
  useEffect(() => { setPage(40) }, [opp, downs, dists, zones, qtrs, types, outcome])

  const plays = data.playRows
  const opps = [...new Set(plays.map(p => p.week + '|' + p.opp))].map(s => s.split('|'))
  const filtered = useMemo(() => plays.filter(p =>
    (opp === 'ALL' || p.opp === opp) && (!downs.length || downs.includes(p.down)) && (!dists.length || dists.includes(distOf(p.togo))) &&
    (!zones.length || zones.includes(zoneOf(p.yl100))) && (!qtrs.length || qtrs.includes(Math.min(p.qtr, 5))) && (!types.length || types.includes(p.type)) &&
    (outcome === 'all' || (outcome === 'win' && p.epa < 0) || (outcome === 'loss' && p.success) || (outcome === 'expl' && p.explosive) || (outcome === 'to' && (p.int || p.fum)) || (outcome === 'sack' && p.type === 'Sack'))
  ), [plays, opp, downs, dists, zones, qtrs, types, outcome])

  const n = filtered.length
  const epa = d3.mean(filtered, p => p.epa), succ = d3.mean(filtered, p => p.success), expl = d3.mean(filtered, p => p.explosive)
  // league baseline in identical situations
  const lg = useMemo(() => {
    if (outcome !== 'all') return null
    const T = [...types].sort().join(',')
    const kinds = { '': ['P', 'R'], 'Run': ['R'], 'Pass,Sack,Scramble': ['P'] }[T]
    if (!kinds) return null
    let N = 0, E = 0, S = 0, X = 0
    for (const r of data.plays.league_cube.rows) {
      const [d, di, z, qq, k, nn, e, s, x] = r
      if (downs.length && !downs.includes(d)) continue; if (dists.length && !dists.includes(di)) continue
      if (zones.length && !zones.includes(z)) continue; if (qtrs.length && !qtrs.includes(qq)) continue; if (!kinds.includes(k)) continue
      N += nn; E += e; S += s; X += x
    }
    return N ? { n: N, epa: E / N, succ: S / N, expl: X / N } : null
  }, [downs, dists, zones, qtrs, types, outcome, data])

  const h = Math.min(380, w * .6), m = { l: 40, r: 12, t: 14, b: 34 }
  const x = d3.scaleLinear([100, 0], [m.l, w - m.r])
  const yd = d3.extent(plays, p => p.yards)
  const y = d3.scaleLinear([Math.max(-20, yd[0]), Math.min(70, yd[1])], [h - m.b, m.t])
  const jitter = i => ((i * 9301 + 49297) % 233280) / 233280 - .5

  return (
    <div className="view">
      <header className="view-h"><div className="kicker">Interactive</div><h1>Play explorer</h1>
        <p className="lede">Slice all {plays.length} defensive snaps (passes, runs, sacks, scrambles) by opponent, down, distance, field zone, quarter and play type. Each filter combination is compared with <b>every other NFL defense in exactly the same situations</b>.</p></header>
      <Panel className="filters">
        <div className="frow">
          <label className="sel">Opponent <select value={opp} onChange={e => setOpp(e.target.value)}><option value="ALL">All opponents</option>{opps.map(([wk, o]) => <option key={wk} value={o}>Wk {wk} · {TEAM_NAMES[o]}</option>)}</select></label>
          <label className="sel">Outcome <select value={outcome} onChange={e => setOutcome(e.target.value)}>{Object.entries(OUTCOMES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <button className="btn ghost sm" onClick={() => { setOpp('ALL'); setDowns([]); setDists([]); setZones([]); setQtrs([]); setTypes([]); setOutcome('all') }}>Reset filters</button>
        </div>
        <Multi label="Down" options={[1, 2, 3, 4].map(d => ({ value: d, label: ['1st', '2nd', '3rd', '4th'][d - 1] }))} value={downs} onChange={setDowns} />
        <Multi label="Yards to go" options={DISTS} value={dists} onChange={setDists} />
        <Multi label="Field zone (offense view)" options={ZONES} value={zones} onChange={setZones} />
        <Multi label="Quarter" options={[1, 2, 3, 4, 5].map(q => ({ value: q, label: q === 5 ? 'OT' : `Q${q}` }))} value={qtrs} onChange={setQtrs} />
        <Multi label="Play type" options={['Pass', 'Run', 'Sack', 'Scramble']} value={types} onChange={setTypes} />
        <p className="note">League comparison is shown for all plays, runs only, or all dropbacks (Pass + Sack + Scramble).</p>
      </Panel>
      <div className="grid kpis">
        <div className="stat"><div className="stat-l">Plays</div><div className="stat-v">{n}</div><div className="stat-s">{lg ? <span>league: {lg.n.toLocaleString()} plays</span> : <span>&nbsp;</span>}</div></div>
        <Cmp label="EPA / play allowed" v={epa} l={lg?.epa} f={fmt.epa} lower />
        <Cmp label="Success rate allowed" v={succ} l={lg?.succ} f={v => fmt.pct(v)} lower />
        <Cmp label="Explosive rate" v={expl} l={lg?.expl} f={v => fmt.pct(v)} lower />
      </div>
      {n > 0 && n < 15 && <p className="note warn">Small sample ({n} plays). Treat these rates as anecdotes, not trends.</p>}
      <Panel kicker="Every snap" title="Field position vs yards gained" source={[SRC.pbp, 'League baseline: all other 31 defenses, 2026 regular season, same down/distance/zone/quarter/play-type filters']}>
        <div ref={ref} className="tip-host"><svg width={w} height={h} role="img" aria-label="Scatter of filtered plays by field position and yards gained">
          <rect x={x(20)} y={m.t} width={x(0) - x(20)} height={h - m.b - m.t} fill={C.coral} opacity={.06} />
          {y.ticks(6).map(t => <g key={t}><line x1={m.l} x2={w - m.r} y1={y(t)} y2={y(t)} className="grid-l" /><text x={m.l - 6} y={y(t) + 4} textAnchor="end" className="axis-t">{t}</text></g>)}
          <line x1={m.l} x2={w - m.r} y1={y(0)} y2={y(0)} className="ref" />
          {[90, 80, 70, 60, 50, 40, 30, 20, 10].map(t => <text key={t} x={x(t)} y={h - 14} textAnchor="middle" className="axis-t">{t === 50 ? '50' : t > 50 ? `own ${100 - t}` : `SEA ${t}`}</text>)}
          <text x={w - m.r} y={h - 2} textAnchor="end" className="axis-l">offense drives → toward Seattle's end zone</text>
          <text transform={`translate(10,${h / 2}) rotate(-90)`} textAnchor="middle" className="axis-l">yards gained</text>
          {filtered.map((p, i) => <circle key={i} cx={x(p.yl100) + jitter(i) * 5} cy={y(Math.max(-20, Math.min(70, p.yards)))} r={p.int || p.fum ? 6 : 3.6} fill={epaColor(p.epa, 2)} stroke={p.int || p.fum ? '#fff' : 'none'} strokeWidth={1.5} opacity={.9}
            onMouseMove={e => tip.show(e, <><b>Wk {p.week} vs {p.opp}</b> · Q{p.qtr} {p.clock}<br />{p.down ? `${['', '1st', '2nd', '3rd', '4th'][p.down]} & ${p.togo}` : ''} at {p.yl100 > 50 ? `own ${100 - p.yl100}` : `SEA ${p.yl100}`}<br />{p.type} · {p.yards} yds · EPA {fmt.epa2(p.epa)}<br /><span className="dim">{p.desc}</span></>)} onMouseLeave={tip.hide} />)}
        </svg>{tip.node}
          <p className="note">Dot color = EPA allowed (<span style={{ color: C.green }}>green: good for Seattle</span>, <span style={{ color: C.coral }}>coral: good for the offense</span>). Outlined dots are takeaways. The shaded strip is the red zone.</p></div>
      </Panel>
      <Panel kicker={`${n} plays`} title="Play-by-play" source={SRC.pbp}>
        <div className="tbl-wrap"><table className="tbl plays"><thead><tr><th>Wk</th><th>Opp</th><th>Q / clock</th><th>Situation</th><th>Type</th><th>Yds</th><th>EPA</th><th>Rushers / box</th><th>Description</th></tr></thead>
          <tbody>{filtered.slice(0, page).map((p, i) => <tr key={i}>
            <td>{p.week}</td><td>{p.opp}</td><td>Q{p.qtr} {p.clock}</td><td>{p.down ? `${['', '1st', '2nd', '3rd', '4th'][p.down]} & ${p.togo}` : '—'} @ {p.yl100 > 50 ? `own ${100 - p.yl100}` : `SEA ${p.yl100}`}</td>
            <td>{p.type}{p.int ? ' · INT' : ''}{p.fum ? ' · FUM' : ''}{p.td ? ' · TD' : ''}</td><td>{p.yards}</td>
            <td><span className="epa-pill" style={{ background: epaColor(p.epa, 2) }}>{fmt.epa2(p.epa)}</span></td>
            <td>{p.type === 'Run' ? (p.box ? `${p.box} in box` : '—') : (p.rushers ? `${p.rushers} rush${p.blitzers ? ` (${p.blitzers} blitz)` : ''}` : '—')}</td>
            <td className="desc">{p.desc}</td></tr>)}</tbody></table></div>
        {page < n && <button className="btn ghost" onClick={() => setPage(page + 80)}>Show more ({n - page} left)</button>}
      </Panel>
    </div>
  )
}

function Cmp({ label, v, l, f, lower }) {
  const better = l != null && v != null && (lower ? v < l : v > l)
  return <div className="stat"><div className="stat-l">{label}</div><div className="stat-v">{v == null ? '—' : f(v)}</div>
    <div className="stat-s">{l != null && v != null ? <span className={better ? 'up' : 'down'}>{better ? '▼ better' : '▲ worse'} than league {f(l)}</span> : <span className="dim">league baseline n/a for this filter</span>}</div></div>
}
