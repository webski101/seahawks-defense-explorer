import React, { useState } from 'react'
import { Panel, Seg, useWidth } from '../components/ui.jsx'
import { fmt, SRC, C, epaColor, mix, ZONES } from '../util.js'

const DEPTHS = ['20+', '10-19', '0-9', 'Behind LOS']
const DIRS = ['left', 'middle', 'right']

function PassGrid({ heat }) {
  const [metric, setMetric] = useState('epa'); const [ref, w] = useWidth()
  const get = (src, d, l) => heat[src].find(c => c.dep === d && c.pass_location === l)
  const totS = heat.sea.reduce((a, c) => a + c.att, 0), totL = heat.league.reduce((a, c) => a + c.att, 0)
  const W = Math.min(w, 620), cw = (W - 60) / 3, ch = 78
  const val = (s, l) => {
    if (!s) return { v: null, t: '—' }
    if (metric === 'epa') return { v: s.epa, t: fmt.epa2(s.epa), c: epaColor(s.epa, .5) }
    if (metric === 'diff') return { v: s.epa - (l?.epa ?? 0), t: fmt.epa2(s.epa - l.epa), c: epaColor(s.epa - l.epa, .4) }
    if (metric === 'comp') return { v: s.comp, t: fmt.pct(s.comp, 0), c: epaColor((s.comp - l.comp) * 2, .4) }
    const sh = s.att / totS, lsh = l.att / totL
    return { v: sh, t: fmt.pct(sh, 0), c: mix('#16385e', C.blue, Math.min(1, sh / .25)), sub: `lg ${fmt.pct(lsh, 0)}` }
  }
  return <div>
    <Seg label="Metric" value={metric} onChange={setMetric} options={[{ value: 'epa', label: 'EPA / attempt' }, { value: 'diff', label: 'vs league' }, { value: 'comp', label: 'Completion %' }, { value: 'share', label: 'Target share' }]} />
    <div ref={ref}><div className="center"><svg width={W} height={ch * 4 + 70} role="img" aria-label="Pass defense heatmap by depth and direction">
      {DEPTHS.map((d, ri) => <g key={d}>
        <text x={50} y={20 + ri * ch + ch / 2 + 4} textAnchor="end" className="lab">{d === 'Behind LOS' ? 'behind' : d + ' yd'}</text>
        {DIRS.map((l, ci) => { const s = get('sea', d, l), lg = get('league', d, l), v = val(s, lg)
          return <g key={l} transform={`translate(${58 + ci * cw},${20 + ri * ch})`}>
            <rect width={cw - 6} height={ch - 6} rx={8} fill={s && s.att < 8 && metric !== 'share' ? '#16385e' : (v.c || '#16385e')} />
            <text x={(cw - 6) / 2} y={ch / 2 - 4} textAnchor="middle" className="cell-v">{v.t}</text>
            <text x={(cw - 6) / 2} y={ch / 2 + 14} textAnchor="middle" className="cell-s">{s ? `${s.att} att · ${s.ints} INT · ${s.tds} TD` : ''}</text>
            {metric !== 'share' && lg && <text x={(cw - 6) / 2} y={ch / 2 + 28} textAnchor="middle" className="cell-s dim">{metric === 'comp' ? `lg ${fmt.pct(lg.comp, 0)}` : `lg ${fmt.epa2(lg.epa)}`}</text>}
            {metric === 'share' && <text x={(cw - 6) / 2} y={ch / 2 + 28} textAnchor="middle" className="cell-s dim">{v.sub}</text>}
          </g> })}
      </g>)}
      <line x1={58} x2={58 + cw * 3 - 6} y1={20 + ch * 3 - 3} y2={20 + ch * 3 - 3} stroke="#fff" strokeWidth={2} strokeDasharray="6 4" />
      {DIRS.map((l, ci) => <text key={l} x={58 + ci * cw + (cw - 6) / 2} y={ch * 4 + 40} textAnchor="middle" className="lab">{l}</text>)}
      <text x={58 + cw * 1.5} y={ch * 4 + 60} textAnchor="middle" className="axis-t">offense's left / middle / right · dashed line = line of scrimmage</text>
    </svg></div></div>
    <p className="note">Cells with fewer than 8 attempts are left uncolored. Color compares with league average (green = better for Seattle).</p>
  </div>
}

function ZoneDown({ heat }) {
  const [src, setSrc] = useState('diff')
  const get = (k, z, d) => heat[k + '_zone_down'].find(c => c.z === z && c.dn === d)
  return <div>
    <Seg label="View" value={src} onChange={setSrc} options={[{ value: 'diff', label: 'SEA vs league' }, { value: 'sea', label: 'SEA success rate' }]} />
    <div className="tbl-wrap"><table className="heat-tbl"><thead><tr><th>Field zone ↓ / Down →</th>{[1, 2, 3, 4].map(d => <th key={d}>{['1st', '2nd', '3rd', '4th'][d - 1]}</th>)}</tr></thead>
      <tbody>{ZONES.map(z => <tr key={z}><th>{z}</th>{[1, 2, 3, 4].map(d => { const s = get('sea', z, d), l = get('league', z, d)
        if (!s) return <td key={d}>—</td>
        if (s.n < 5) return <td key={d} className="lowsample" title={`${s.n} plays`}><b>n={s.n}</b><small>too few plays</small></td>
        const diff = s.success - l.success
        return <td key={d} style={{ background: epaColor(src === 'diff' ? diff : s.success - .45, .15) }} title={`${s.n} plays`}>
          <b>{src === 'diff' ? (Math.round(diff * 100) > 0 ? '+' : '') + (Math.round(diff * 100) || 0) + ' pts' : fmt.pct(s.success, 0)}</b><small>{s.n} plays · lg {fmt.pct(l.success, 0)}</small></td> })}</tr>)}</tbody></table></div>
    <p className="note">Success rate allowed = share of offensive plays with positive EPA. Field zones are from the offense's view: "Own 1-20" means backed up deep, "SEA 40-21" means Seattle's 40 to 21, and "Red Zone" means inside Seattle's 20. Green means Seattle allows less success than the league in that cell.</p>
  </div>
}

const LANES = [['left_end', 'L end'], ['left_tackle', 'L tackle'], ['left_guard', 'L guard'], ['middle', 'Middle'], ['right_guard', 'R guard'], ['right_tackle', 'R tackle'], ['right_end', 'R end']]
function RunLanes({ heat }) {
  const [ref, w] = useWidth(); const W = Math.min(w, 760), lw = W / 7
  const get = (k, l) => heat[k + '_runs'].find(c => c.lane === l)
  return <div ref={ref}><div className="center"><svg width={W} height={230} role="img" aria-label="Run defense by gap">
    {LANES.map(([k, l], i) => { const s = get('sea', k), lg = get('league', k); if (!s) return null
      const hgt = 40 + Math.min(1, s.n / 60) * 90
      return <g key={k} transform={`translate(${i * lw},0)`}>
        <rect x={4} y={140 - hgt} width={lw - 8} height={hgt} rx={8} fill={epaColor(s.epa, .35)} />
        <text x={lw / 2} y={140 - hgt + 20} textAnchor="middle" className="cell-v sm">{fmt.num(s.ypc, 1)}</text>
        <text x={lw / 2} y={140 - hgt + 34} textAnchor="middle" className="cell-s">yds/carry</text>
        <text x={lw / 2} y={160} textAnchor="middle" className="lab">{l}</text>
        <text x={lw / 2} y={176} textAnchor="middle" className="axis-t">{s.n} runs</text>
        <text x={lw / 2} y={192} textAnchor="middle" className="axis-t">EPA {fmt.epa2(s.epa)}</text>
        <text x={lw / 2} y={208} textAnchor="middle" className="axis-t dim">lg {fmt.num(lg?.ypc, 1)} ypc</text>
      </g> })}
    {[1.5, 2.5, 3.5, 4.5, 5.5].map((p, i) => <rect key={i} x={p * lw - 9} y={128} width={18} height={18} rx={4} fill={C.grey} opacity={.9} />)}
  </svg></div><p className="note">Bar height shows how often opponents ran there, and color shows EPA per carry allowed. Grey blocks are the five offensive linemen. Gaps are as charted in nflverse play-by-play (run_location + run_gap).</p></div>
}

export default function Heatmaps({ data }) {
  const h = data.heat
  return <div className="view">
    <header className="view-h"><div className="kicker">Spatial</div><h1>Heatmaps</h1><p className="lede">Where offenses attack Seattle, and what it costs them. Pass depth and direction, success by field zone and down, and run defense gap by gap. Every cell is compared with the rest of the league.</p></header>
    <div className="grid two">
      <Panel kicker="Pass defense" title="Depth × direction" source={[SRC.pbp + ' — air_yards & pass_location, attempts excluding sacks']}><PassGrid heat={h} /></Panel>
      <Panel kicker="Situational" title="Success rate allowed by field zone & down" source={SRC.pbp}><ZoneDown heat={h} /></Panel>
    </div>
    <Panel kicker="Run defense" title="Gap by gap" source={SRC.pbp}><RunLanes heat={h} /></Panel>
  </div>
}
