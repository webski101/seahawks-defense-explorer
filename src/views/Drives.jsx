import React, { useMemo, useState } from 'react'
import * as d3 from 'd3'
import { Panel, Seg, useTip, useWidth } from '../components/ui.jsx'
import { fmt, SRC, TEAM_NAMES, C } from '../util.js'

const RES = {
  'Touchdown': { c: C.coral, g: 'Touchdown' }, 'Field goal': { c: C.gold, g: 'Field goal' },
  'Punt': { c: C.green, g: 'Punt' }, 'Turnover': { c: '#B6FF6E', g: 'Turnover' }, 'Defensive TD': { c: '#B6FF6E', g: 'Turnover' },
  'Turnover on downs': { c: '#3FD0A0', g: 'Downs' }, 'Missed field goal': { c: '#7FA8C9', g: 'Missed FG' },
  'End of half': { c: '#5d7896', g: 'End of half' }, 'Safety': { c: '#B6FF6E', g: 'Safety' },
}
const GROUPS = ['Touchdown', 'Field goal', 'Punt', 'Turnover', 'Downs', 'Missed FG', 'End of half', 'Safety']
const gcol = g => Object.values(RES).find(r => r.g === g)?.c || C.grey

function Field({ w, h, x, top }) {
  return <g>
    <rect x={x(110)} y={top} width={x(-10) - x(110)} height={h} fill="#0f3d24" rx={4} />
    <rect x={x(110)} y={top} width={x(100) - x(110)} height={h} fill="#123b6a" />
    <rect x={x(0)} y={top} width={x(-10) - x(0)} height={h} fill={C.green} opacity={.85} />
    <text x={(x(0) + x(-10)) / 2} y={top + h / 2 + 4} textAnchor="middle" className="ez" transform={`rotate(-90 ${(x(0) + x(-10)) / 2} ${top + h / 2})`}>SEA</text>
    <text x={(x(100) + x(110)) / 2} y={top + h / 2 + 4} textAnchor="middle" className="ez" transform={`rotate(-90 ${(x(100) + x(110)) / 2} ${top + h / 2})`}>OPP</text>
    {d3.range(10, 100, 10).map(yl => <g key={yl}>
      <line x1={x(yl)} x2={x(yl)} y1={top} y2={top + h} stroke="#ffffff" opacity={.35} />
      {w > 520 && <text x={x(yl)} y={top - 4} textAnchor="middle" className="yd">{yl > 50 ? 100 - yl : yl}</text>}
    </g>)}
    <line x1={x(50)} x2={x(50)} y1={top} y2={top + h} stroke="#fff" opacity={.7} strokeWidth={2} />
    <line x1={x(20)} x2={x(20)} y1={top} y2={top + h} stroke={C.coral} opacity={.6} strokeDasharray="4 3" />
  </g>
}

export default function Drives({ data }) {
  const all = data.drives
  const [mode, setMode] = useState('arcs')
  const [opp, setOpp] = useState('ALL')
  const [focus, setFocus] = useState(null)
  const tip = useTip()
  const [ref, w] = useWidth()
  const drives = all.filter(d => opp === 'ALL' || d.opp === opp)
  const opps = [...new Set(all.map(d => d.week + '|' + d.opp))].map(s => s.split('|'))
  const counts = d3.rollup(drives, v => v.length, d => RES[d.result]?.g || d.result)
  const stops = drives.filter(d => !['Touchdown', 'Field goal'].includes(d.result)).length
  const x = d3.scaleLinear([110, -10], [8, w - 8])
  const fieldH = 70
  const arcTop = Math.min(300, w * 0.38)
  const H = arcTop + fieldH + 10

  const desc = d => <><b>Week {d.week} vs {d.opp}</b> · Q{d.qtr} {d.clock}<br />Start: {d.start > 50 ? `OPP ${100 - d.start}` : `SEA ${d.start}`} → End: {d.end === 0 ? 'end zone' : d.end > 50 ? `OPP ${100 - d.end}` : `SEA ${d.end}`}<br />{d.plays} plays · drive EPA {fmt.epa2(d.epa)}<br /><b style={{ color: RES[d.result]?.c }}>{d.result}</b></>

  const weeks = [...new Set(drives.map(d => d.week))]
  const rowH = 7
  const stripRows = useMemo(() => {
    const out = []; weeks.forEach(wk => { drives.filter(d => d.week === wk).forEach((d, i) => out.push({ ...d, row: i, wk })) }); return out
  }, [drives])
  const maxRows = d3.max(weeks.map(wk => drives.filter(d => d.week === wk).length)) || 1
  const gameH = maxRows * rowH + 22

  return (
    <div className="view">
      <header className="view-h">
        <div className="kicker">Signature view</div>
        <h1>The Drive Graveyard</h1>
        <p className="lede">Every opponent possession against the 2026 Seahawks, drawn from where it started to where it died. Each arc runs left to right toward Seattle's end zone, and its width is the yardage gained. The markers stacked on the field show where each drive ended. <span style={{ color: C.green }}>Green</span> means Seattle got a stop. <span style={{ color: C.gold }}>Gold</span> is a field goal and <span style={{ color: C.coral }}>coral</span> is a touchdown. Out of {drives.length} drives, <b>{stops}</b> ({fmt.pct(stops / drives.length, 0)}) produced no points.</p>
      </header>
      <Panel right={<div className="ctrls">
        <Seg label="View" value={mode} onChange={setMode} options={[{ value: 'arcs', label: 'Arcs' }, { value: 'strips', label: 'Game by game' }]} />
        <label className="sel">Opponent <select value={opp} onChange={e => setOpp(e.target.value)}><option value="ALL">All games</option>{opps.map(([wk, o]) => <option key={wk} value={o}>Wk {wk} · {o}</option>)}</select></label>
      </div>} source={[SRC.pbp + ' — drive result = nflfastR fixed_drive_result; end spot = last scrimmage play spot + yards gained']}>
        <div className="legend">
          {GROUPS.filter(g => counts.get(g)).map(g => <button key={g} className={`lg ${focus && focus !== g ? 'dim' : ''}`} onClick={() => setFocus(focus === g ? null : g)} aria-pressed={focus === g}><i style={{ background: gcol(g) }} />{g} <b>{counts.get(g)}</b></button>)}
        </div>
        <div ref={ref} className="tip-host">
          {mode === 'arcs' ? (
            <svg width={w} height={H} role="img" aria-label={`Arc chart of ${drives.length} opponent drives`}>
              <Field w={w} h={fieldH} x={x} top={arcTop} />
              {(() => {
                const order = { 'Touchdown': 0, 'Field goal': 1 }
                const sorted = [...drives].sort((a, b) => (order[a.result] ?? 2) - (order[b.result] ?? 2))
                const span = Math.abs(x(0) - x(100))
                const stack = {}
                return sorted.map((d, i) => {
                  const g = RES[d.result]?.g; const dim = focus && focus !== g
                  const x1 = x(d.start), x2 = x(d.end), hgt = Math.max(14, Math.min(arcTop - 12, Math.abs(x2 - x1) / span * (arcTop - 12) * 1.25))
                  const path = `M${x1},${arcTop} C${x1},${arcTop - hgt * 1.33} ${x2},${arcTop - hgt * 1.33} ${x2},${arcTop}`
                  const bin = Math.round(d.end / 3); stack[bin] = (stack[bin] || 0) + 1
                  const dy = arcTop + fieldH - 8 - (stack[bin] - 1) * 7.5
                  const stop = !['Touchdown', 'Field goal'].includes(d.result)
                  return <g key={i} className="arc" opacity={dim ? .05 : 1}>
                    <path d={path} fill="none" stroke={RES[d.result]?.c} strokeWidth={stop ? 1.6 : 1.3} opacity={stop ? .85 : .5} />
                    <path d={path} fill="none" stroke="transparent" strokeWidth={9} onMouseMove={e => tip.show(e, desc(d))} onMouseLeave={tip.hide} />
                    {d.end > 0 && <rect x={x2 - 3.5} y={Math.max(arcTop + 2, dy - 3)} width={7} height={6.5} rx={2.5} fill={RES[d.result]?.c} onMouseMove={e => tip.show(e, desc(d))} onMouseLeave={tip.hide} />}
                  </g>
                })
              })()}
            </svg>
          ) : (
            <svg width={w} height={weeks.length * gameH + 10} role="img" aria-label="Drives game by game">
              {weeks.map((wk, gi) => {
                const top = gi * gameH, g = data.weekly.find(x => x.week === wk)
                return <g key={wk}>
                  <rect x={x(100)} y={top + 16} width={x(0) - x(100)} height={gameH - 22} fill="#0f3d24" opacity={.55} rx={3} />
                  {[80, 60, 50, 40, 20].map(yl => <line key={yl} x1={x(yl)} x2={x(yl)} y1={top + 16} y2={top + gameH - 6} stroke="#fff" opacity={yl === 50 ? .4 : .15} />)}
                  <rect x={x(0)} y={top + 16} width={x(-10) - x(0)} height={gameH - 22} fill={C.green} opacity={.6} rx={3} />
                  <text x={x(100)} y={top + 12} className="lab">Week {wk} {g?.home ? 'vs' : '@'} {TEAM_NAMES[g?.opp] || g?.opp} · {g?.result} {g?.pf}-{g?.pa}</text>
                </g>
              })}
              {stripRows.map((d, i) => {
                const gi = weeks.indexOf(d.wk), y = gi * gameH + 19 + d.row * rowH, g = RES[d.result]?.g
                return <g key={i} opacity={focus && focus !== g ? .08 : 1} onMouseMove={e => tip.show(e, desc(d))} onMouseLeave={tip.hide}>
                  <line x1={x(d.start)} x2={x(d.end)} y1={y} y2={y} stroke={RES[d.result]?.c} strokeWidth={4} strokeLinecap="round" />
                  <circle cx={x(d.end)} cy={y} r={3} fill="#fff" />
                </g>
              })}
            </svg>
          )}
          {tip.node}
        </div>
      </Panel>
      <div className="grid two">
        <Panel kicker="Where drives die" title="End spot of drives that produced no points" source={SRC.pbp}>
          <DeathHist drives={drives.filter(d => !['Touchdown', 'Field goal', 'End of half'].includes(d.result))} />
        </Panel>
        <Panel kicker="Drive efficiency" title="Drive starts vs outcomes" source={SRC.pbp}>
          <StartTable drives={drives} />
        </Panel>
      </div>
    </div>
  )
}

function DeathHist({ drives }) {
  const [ref, w] = useWidth(); const h = 200
  const bins = d3.bin().domain([0, 100]).thresholds(d3.range(0, 101, 10))(drives.map(d => d.end))
  const x = d3.scaleLinear([100, 0], [30, w - 10]); const y = d3.scaleLinear([0, d3.max(bins, b => b.length) || 1], [h - 30, 10])
  return <div ref={ref}><svg width={w} height={h} role="img" aria-label="Histogram of where stopped drives ended">
    {bins.map(b => <g key={b.x0}><rect x={x(b.x1) + 1} width={Math.max(0, x(b.x0) - x(b.x1) - 2)} y={y(b.length)} height={h - 30 - y(b.length)} fill={C.green} rx={3} />
      <text x={(x(b.x0) + x(b.x1)) / 2} y={y(b.length) - 4} textAnchor="middle" className="axis-t">{b.length || ''}</text></g>)}
    {[100, 80, 60, 50, 40, 20, 0].map(t => <text key={t} x={x(t)} y={h - 12} textAnchor="middle" className="axis-t">{t === 100 ? 'OPP goal' : t === 0 ? 'SEA goal' : t === 50 ? '50' : t > 50 ? `OPP ${100 - t}` : `SEA ${t}`}</text>)}
  </svg><p className="note">{fmt.pct(drives.filter(d => d.end > 50).length / (drives.length || 1), 0)} of Seattle's stops ended before the opponent crossed midfield.</p></div>
}

function StartTable({ drives }) {
  const buckets = [['Own 1-20', d => d.start > 80], ['Own 21-35', d => d.start > 65 && d.start <= 80], ['Own 36-50', d => d.start > 50 && d.start <= 65], ['SEA territory', d => d.start <= 50]]
  return <table className="tbl"><thead><tr><th>Opponent starts at</th><th>Drives</th><th>Pts drive %</th><th>TD %</th><th>Avg plays</th></tr></thead><tbody>
    {buckets.map(([l, f]) => { const ds = drives.filter(f); const sc = ds.filter(d => ['Touchdown', 'Field goal'].includes(d.result)).length; const td = ds.filter(d => d.result === 'Touchdown').length
      return <tr key={l}><td>{l}</td><td>{ds.length}</td><td>{ds.length ? fmt.pct(sc / ds.length, 0) : '—'}</td><td>{ds.length ? fmt.pct(td / ds.length, 0) : '—'}</td><td>{ds.length ? fmt.num(d3.mean(ds, d => d.plays), 1) : '—'}</td></tr> })}
  </tbody></table>
}
