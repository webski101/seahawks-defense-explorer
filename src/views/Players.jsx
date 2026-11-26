import React, { useState, useMemo } from 'react'
import * as d3 from 'd3'
import { Panel, Seg, useTip, useWidth } from '../components/ui.jsx'
import { fmt, SRC, C } from '../util.js'

const GROUPS = { ALL: 'All', DL: 'Defensive line / edge', LB: 'Linebackers', DB: 'Secondary' }

function Spark({ weekly, k, color = C.green, w = 120, h = 30 }) {
  const pts = weekly.filter(d => d[k] != null)
  if (pts.length < 2) return <svg width={w} height={h} />
  const x = d3.scaleLinear(d3.extent(pts, d => d.week), [3, w - 3]); const y = d3.scaleLinear([0, d3.max(pts, d => d[k]) || 1], [h - 3, 3])
  return <svg width={w} height={h} aria-hidden><path d={d3.line().x(d => x(d.week)).y(d => y(d[k]))(pts)} fill="none" stroke={color} strokeWidth={2} />{pts.map(d => <circle key={d.week} cx={x(d.week)} cy={y(d[k])} r={2} fill={color} />)}</svg>
}

function Card({ p, onOpen, active }) {
  const isRush = p.group === 'DL' || (p.group === 'LB' && (p.pressures || 0) >= 8)
  const isCov = p.group === 'DB' || (p.targets || 0) >= 15
  return (
    <button className={`pcard ${active ? 'active' : ''}`} onClick={() => onOpen(p)} aria-label={`${p.name} details`}>
      <div className="pc-top">
        <span className="jersey">{p.jersey ?? '–'}</span>
        <div><div className="pname">{p.name}</div><div className="ppos">{p.pos} · {p.games} G{p.exp != null ? ` · yr ${p.exp + 1}` : ''}</div></div>
      </div>
      <div className="snapbar" title={`${fmt.pct(p.snap_share, 0)} of defensive snaps`}><i style={{ width: `${(p.snap_share || 0) * 100}%` }} /><span>{fmt.int(p.snaps)} snaps · {fmt.pct(p.snap_share, 0)}</span></div>
      <div className="pc-stats">
        <div><b>{p.tackles}</b><small>Tackles</small></div>
        {isRush ? <><div><b>{fmt.num(p.sacks, p.sacks % 1 ? 1 : 0)}</b><small>Sacks</small></div><div><b>{fmt.int(p.pressures)}</b><small>Pressures</small></div></>
          : isCov ? <><div><b>{p.ints}</b><small>INT</small></div><div><b>{p.pd}</b><small>PD</small></div></>
            : <><div><b>{fmt.num(p.tfl)}</b><small>TFL</small></div><div><b>{p.pd}</b><small>PD</small></div></>}
        <div><b>{p.mtk_pct == null ? '—' : fmt.pct(p.mtk_pct, 0)}</b><small>Miss tkl%</small></div>
      </div>
      {isCov && p.targets ? <div className="pc-cov">Coverage: {p.cmp_allowed}/{p.targets} · {fmt.int(p.yds_allowed)} yds · {p.td_allowed} TD · rating {fmt.num(p.rating_allowed, 1)}</div>
        : isRush && p.pressures_pctile != null ? <div className="pc-cov">Pressures: {fmt.pct(p.pressures_pctile, 0)} percentile among all NFL defenders</div> : <div className="pc-cov">&nbsp;</div>}
      <div className="pc-spark"><small>Snaps by week</small><Spark weekly={p.weekly} k="snaps" /></div>
    </button>
  )
}

function Detail({ p, onClose }) {
  const [ref, w] = useWidth(600); const h = 200, m = { l: 36, r: 10, t: 14, b: 30 }
  const tip = useTip()
  const wk = p.weekly
  const maxW = Math.max(11, d3.max(wk, d => d.week) || 11)
  const x = d3.scaleBand(d3.range(1, maxW + 1), [m.l, w - m.r]).padding(.2)
  const y = d3.scaleLinear([0, 1], [h - m.b, m.t])
  const y2 = d3.scaleLinear([0, d3.max(wk, d => Math.max(d.tackles || 0, d.pressures || 0)) || 1], [h - m.b, m.t])
  return (
    <Panel className="detail" kicker={`#${p.jersey ?? '–'} · ${p.pos}${p.college ? ' · ' + p.college : ''}`} title={p.name} right={<button className="btn ghost sm" onClick={onClose}>Close ✕</button>} source={[SRC.stats, SRC.pfr, SRC.snaps]}>
      <div className="grid kpis small">
        {[['Snaps', fmt.int(p.snaps)], ['Snap share', fmt.pct(p.snap_share, 0)], ['Tackles (solo)', `${p.tackles} (${p.solo})`], ['TFL', fmt.num(p.tfl)], ['Sacks', fmt.num(p.sacks, 1)], ['QB hits', p.qb_hits], ['Pressures', fmt.int(p.pressures)], ['Hurries', fmt.int(p.hurries)], ['INT', p.ints], ['Passes defensed', p.pd], ['Forced fumbles', p.ff], ['Missed tackles', `${fmt.int(p.missed_tackles)} (${fmt.pct(p.mtk_pct, 1)})`], ['Targets in cov.', fmt.int(p.targets)], ['Cmp allowed', p.targets ? `${p.cmp_allowed} (${fmt.pct(p.cmp_allowed / p.targets, 0)})` : '—'], ['Yds / target', fmt.num(p.yds_per_tgt, 1)], ['Rating allowed', fmt.num(p.rating_allowed, 1)]].map(([l, v]) => <div className="stat mini" key={l}><div className="stat-l">{l}</div><div className="stat-v">{v}</div></div>)}
      </div>
      <div ref={ref} className="tip-host"><svg width={w} height={h} role="img" aria-label={`${p.name} weekly snap share, tackles and pressures`}>
        {[0, .5, 1].map(t => <g key={t}><line x1={m.l} x2={w - m.r} y1={y(t)} y2={y(t)} className="grid-l" /><text x={m.l - 4} y={y(t) + 4} textAnchor="end" className="axis-t">{t * 100}%</text></g>)}
        {d3.range(1, maxW + 1).map(n => { const d = wk.find(z => z.week === n); return <g key={n} onMouseMove={e => d && tip.show(e, <><b>Week {n}</b><br />Snaps {d.snaps} ({fmt.pct(d.snap_pct, 0)})<br />Tackles {d.tackles}{d.pressures != null && <><br />Pressures {d.pressures}</>}{d.sacks ? <><br />Sacks {d.sacks}</> : null}</>)} onMouseLeave={tip.hide}>
          <rect x={x(n)} width={x.bandwidth()} y={d ? y(d.snap_pct || 0) : h - m.b} height={d ? h - m.b - y(d.snap_pct || 0) : 0} fill="#24507f" rx={3} />
          {d && <circle cx={x(n) + x.bandwidth() * .35} cy={y2(d.tackles || 0)} r={4} fill={C.grey} />}
          {d && d.pressures != null && <circle cx={x(n) + x.bandwidth() * .65} cy={y2(d.pressures)} r={4} fill={C.green} />}
          <text x={x(n) + x.bandwidth() / 2} y={h - m.b + 14} textAnchor="middle" className="axis-t">{n}</text>
        </g> })}
      </svg>{tip.node}
        <p className="note"><i className="sw" style={{ background: '#24507f' }} /> snap share <i className="sw" style={{ background: C.grey }} /> tackles <i className="sw" style={{ background: C.green }} /> pressures (dots on their own scale, max {d3.max(wk, d => Math.max(d.tackles || 0, d.pressures || 0))}).</p></div>
    </Panel>
  )
}

export default function Players({ data }) {
  const [g, setG] = useState('ALL'); const [sel, setSel] = useState(null)
  const [sortK, setSortK] = useState('snaps'); const [dir, setDir] = useState(-1)
  const list = data.players.filter(p => (g === 'ALL' || p.group === g) && (p.snaps || 0) >= 30)
  const cols = [['name', 'Player'], ['pos', 'Pos'], ['snaps', 'Snaps'], ['snap_share', 'Snap %'], ['tackles', 'Tkl'], ['tfl', 'TFL'], ['sacks', 'Sck'], ['pressures', 'Press'], ['qb_hits', 'QBH'], ['ints', 'INT'], ['pd', 'PD'], ['ff', 'FF'], ['mtk_pct', 'MTkl%'], ['targets', 'Tgt'], ['yds_per_tgt', 'Yds/Tgt'], ['rating_allowed', 'Rtg']]
  const sorted = useMemo(() => [...list].sort((a, b) => { const va = a[sortK] ?? -1, vb = b[sortK] ?? -1; return (typeof va === 'string' ? va.localeCompare(vb) : va - vb) * dir }), [list, sortK, dir])
  const fmtc = (k, v) => v == null ? '—' : k === 'snap_share' || k === 'mtk_pct' ? fmt.pct(v, 0) : k === 'yds_per_tgt' || k === 'rating_allowed' ? fmt.num(v, 1) : k === 'sacks' || k === 'tfl' ? fmt.num(v, v % 1 ? 1 : 0) : v
  return (
    <div className="view">
      <header className="view-h"><div className="kicker">Personnel</div><h1>Player cards</h1>
        <p className="lede">Every Seahawks defender with 30+ defensive snaps. Pass rushers show pressures and sacks, and defensive backs show coverage numbers (targets, completions, yards and passer rating allowed when targeted, as charted by Pro Football Reference). Tap a card for week-by-week usage.</p></header>
      <div className="ctrls bar"><Seg label="Position group" value={g} onChange={setG} options={Object.entries(GROUPS).map(([v, l]) => ({ value: v, label: l }))} /></div>
      {sel && <Detail p={sel} onClose={() => setSel(null)} />}
      <div className="cards">{list.map(p => <Card key={p.id} p={p} onOpen={setSel} active={sel?.id === p.id} />)}</div>
      <p className="source"><span className="src-tag">Source</span> {SRC.stats}; pressures, coverage & missed tackles: {SRC.pfr}; snaps: {SRC.snaps}. Passer rating allowed is computed from PFR's season totals (targets, completions, yards, TDs, INTs).</p>
      <Panel kicker="Sortable" title="Full defensive stat table" source={[SRC.stats, SRC.pfr, SRC.snaps]}>
        <div className="tbl-wrap"><table className="tbl sortable"><thead><tr>{cols.map(([k, l]) => <th key={k} aria-sort={sortK === k ? (dir > 0 ? 'ascending' : 'descending') : 'none'}><button onClick={() => { if (sortK === k) setDir(-dir); else { setSortK(k); setDir(-1) } }}>{l}{sortK === k ? (dir > 0 ? ' ▲' : ' ▼') : ''}</button></th>)}</tr></thead>
          <tbody>{sorted.map(p => <tr key={p.id} onClick={() => { setSel(p); window.scrollTo({ top: 0, behavior: 'smooth' }) }} className="clickable">{cols.map(([k]) => <td key={k}>{k === 'name' ? <b>{p.name}</b> : fmtc(k, p[k])}</td>)}</tr>)}</tbody></table></div>
      </Panel>
    </div>
  )
}
