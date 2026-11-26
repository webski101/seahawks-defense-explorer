import React, { useMemo } from 'react'
import * as d3 from 'd3'
import { Panel, Stat, RankBadge, useTip, useWidth } from '../components/ui.jsx'
import { fmt, ord, METRICS, SRC, TEAM_NAMES, C, rankClass } from '../util.js'

function insights(sea, league) {
  const r = sea.rank, out = []
  const say = (k, txt) => r[k] != null && out.push({ k, r: r[k], txt })
  if (r.explosive_rate <= 5) say('explosive_rate', `Only ${fmt.pct(sea.explosive_rate)} of snaps against Seattle go for an explosive play (20+ yd pass / 10+ yd run) — ${ord(r.explosive_rate)} in the NFL. League average: ${fmt.pct(league.explosive_rate)}.`)
  if (r.success <= 5) say('success', `Opponents "win" just ${fmt.pct(sea.success)} of their snaps (positive EPA) — ${ord(r.success)} in the league.`)
  if (r.score_drive_rate <= 5) say('score_drive_rate', `Only ${fmt.pct(sea.score_drive_rate)} of opponent drives end in points — ${ord(r.score_drive_rate)}.`)
  if (r.pressure_rate <= 5) say('pressure_rate', `The rush generates ${fmt.pct(sea.pressure_rate)} pressures per dropback (${ord(r.pressure_rate)}) while blitzing only ${fmt.pct(sea.blitz_rate)} of the time (${ord(33 - r.blitz_rate)} least) — pressure without sending extra bodies.`)
  if (r.ypc <= 5) say('ypc', `Runs against Seattle average ${fmt.num(sea.ypc, 2)} yards — ${ord(r.ypc)} in the NFL.`)
  if (r.takeaways >= 17) say('takeaways', `The one soft spot: ${fmt.int(sea.takeaways)} takeaways (${ord(r.takeaways)}), including just ${fmt.int(sea.fum_rec)} fumble recoveries. The defense wins on efficiency, not turnovers.`)
  if (r.rz_td_rate >= 17) say('rz_td_rate', `Bend-don't-break isn't the story: when opponents do reach the red zone they score TDs on ${fmt.pct(sea.rz_td_rate)} of those drives (${ord(r.rz_td_rate)}). The trick is not letting them get there.`)
  return out
}

function RankLadder({ sea }) {
  const [ref, w] = useWidth()
  const rows = METRICS.filter(m => sea.rank[m.k] != null && !m.neutral)
  const x = d3.scaleLinear([1, 32], [190, w - 70])
  return (
    <div ref={ref} className="tip-host">
      <svg width={w} height={rows.length * 26 + 30} role="img" aria-label="League rank for each defensive metric">
        <text x={x(1)} y={14} className="axis-t" textAnchor="middle">1st</text>
        <text x={x(16.5)} y={14} className="axis-t" textAnchor="middle">16th</text>
        <text x={x(32)} y={14} className="axis-t" textAnchor="middle">32nd</text>
        {rows.map((m, i) => {
          const y = 34 + i * 26, rk = sea.rank[m.k]
          return <g key={m.k}>
            <text x={0} y={y + 4} className="lab">{m.l}</text>
            <line x1={x(1)} x2={x(32)} y1={y} y2={y} stroke="#25476e" strokeWidth={6} strokeLinecap="round" />
            <line x1={x(1)} x2={x(rk)} y1={y} y2={y} stroke={rk <= 10 ? C.green : rk <= 22 ? C.grey : C.coral} strokeWidth={6} strokeLinecap="round" opacity={.35} />
            <circle cx={x(rk)} cy={y} r={8} fill={rk <= 10 ? C.green : rk <= 22 ? C.grey : C.coral} />
            <text x={x(rk)} y={y + 3.5} textAnchor="middle" className="dot-t">{rk}</text>
            <text x={w - 64} y={y + 4} className="val">{m.f(sea[m.k])}</text>
          </g>
        })}
      </svg>
    </div>
  )
}

function Scatter({ teams }) {
  const [ref, w] = useWidth()
  const h = Math.min(440, w * 0.75), m = { l: 46, r: 14, t: 14, b: 40 }
  const tip = useTip()
  const xs = d3.extent(teams, t => t.pass_epa), ys = d3.extent(teams, t => t.rush_epa)
  const x = d3.scaleLinear([xs[1] + .02, xs[0] - .02], [m.l, w - m.r]) // flipped: better (lower) to the right
  const y = d3.scaleLinear([ys[1] + .02, ys[0] - .02], [h - m.b, m.t])
  const mx = d3.mean(teams, t => t.pass_epa), my = d3.mean(teams, t => t.rush_epa)
  return (
    <div ref={ref} className="tip-host">
      <svg width={w} height={h} role="img" aria-label="Scatter of all 32 defenses: pass EPA vs rush EPA allowed">
        <rect x={x(mx)} y={m.t} width={w - m.r - x(mx)} height={y(my) - m.t} fill={C.green} opacity={.07} />
        <text x={w - m.r - 6} y={m.t + 16} textAnchor="end" className="quad">Elite vs pass & run</text>
        <line x1={x(mx)} x2={x(mx)} y1={m.t} y2={h - m.b} className="ref" />
        <line x1={m.l} x2={w - m.r} y1={y(my)} y2={y(my)} className="ref" />
        {x.ticks(5).map(t => <text key={t} x={x(t)} y={h - m.b + 16} className="axis-t" textAnchor="middle">{fmt.epa2(t)}</text>)}
        {y.ticks(5).map(t => <text key={t} x={m.l - 6} y={y(t) + 4} className="axis-t" textAnchor="end">{fmt.epa2(t)}</text>)}
        <text x={(m.l + w) / 2} y={h - 4} className="axis-l" textAnchor="middle">Pass EPA/play allowed → better</text>
        <text transform={`translate(12,${h / 2}) rotate(-90)`} className="axis-l" textAnchor="middle">Rush EPA/play allowed → better</text>
        {teams.map(t => {
          const sea = t.team === 'SEA'
          return <g key={t.team} transform={`translate(${x(t.pass_epa)},${y(t.rush_epa)})`} onMouseMove={e => tip.show(e, <><b>{TEAM_NAMES[t.team]} ({t.team})</b><br />Pass EPA {fmt.epa(t.pass_epa)} ({ord(t.rank.pass_epa)})<br />Rush EPA {fmt.epa(t.rush_epa)} ({ord(t.rank.rush_epa)})<br />Overall {fmt.epa(t.epa_play)} ({ord(t.rank.epa_play)})</>)} onMouseLeave={tip.hide}>
            <circle r={sea ? 15 : 11} fill={sea ? C.green : '#1d4370'} stroke={sea ? '#fff' : '#3a6597'} strokeWidth={sea ? 2 : 1} />
            <text textAnchor="middle" y={3.5} className={sea ? 'team-t sea' : 'team-t'}>{t.team}</text>
          </g>
        })}
      </svg>
      {tip.node}
    </div>
  )
}

export default function Overview({ data }) {
  const { team, meta, weekly } = data
  const sea = team.sea, L = team.league
  const ins = useMemo(() => insights(sea, L), [sea, L])
  const done = weekly.filter(w => w.result)
  return (
    <div className="view">
      <section className="hero">
        <div className="hero-txt">
          <div className="kicker">2026 Seattle Seahawks · Defense · {meta.sea_games} games · data through {meta.pbp_through}</div>
          <h1>The defense that <span className="hl">doesn't give you anything.</span></h1>
          <p className="lede">Seattle is <b>{meta.record}</b> and allowing <b>{fmt.num(sea.pts_allowed_pg, 1)}</b> points per game ({ord(sea.rank.pts_allowed_pg)}). Its defense ranks <b>{ord(sea.rank.success)}</b> in success rate, <b>{ord(sea.rank.explosive_rate)}</b> in explosive plays allowed and <b>{ord(sea.rank.score_drive_rate)}</b> in scoring-drive rate. All {fmt.int(sea.plays)} defensive snaps and {data.drives.length} opponent drives are below, every one traceable to public play-by-play.</p>
          <div className="hero-cta"><a className="btn" href="#/drives">See every drive they killed →</a><a className="btn ghost" href="#/legion">Is this the Legion of Boom?</a></div>
        </div>
        <div className="hero-strip" aria-label="Results so far">
          {done.map(g => <a key={g.week} href="#/weekly" className={`chip ${g.result}`} title={`Week ${g.week} ${g.home ? 'vs' : '@'} ${g.opp}: ${g.result} ${g.pf}-${g.pa}`}><small>W{g.week}</small><b>{g.home ? '' : '@'}{g.opp}</b><span>{g.result} {g.pf}-{g.pa}</span></a>)}
        </div>
      </section>

      <div className="grid kpis">
        <Stat label="EPA / play allowed" value={fmt.epa(sea.epa_play)} rank={sea.rank.epa_play} sub={`lg ${fmt.epa(L.epa_play)}`} />
        <Stat label="Success rate allowed" value={fmt.pct(sea.success)} rank={sea.rank.success} sub={`lg ${fmt.pct(L.success)}`} />
        <Stat label="Explosive play rate" value={fmt.pct(sea.explosive_rate)} rank={sea.rank.explosive_rate} sub={`lg ${fmt.pct(L.explosive_rate)}`} />
        <Stat label="Drives ending in points" value={fmt.pct(sea.score_drive_rate)} rank={sea.rank.score_drive_rate} sub={`lg ${fmt.pct(L.score_drive_rate)}`} />
        <Stat label="Pressures / dropback" value={fmt.pct(sea.pressure_rate)} rank={sea.rank.pressure_rate} sub={`${fmt.int(sea.pressures)} pressures`} />
        <Stat label="Sacks" value={fmt.int(sea.sacks)} rank={sea.rank.sacks} sub={`${fmt.pct(sea.sack_rate)} of dropbacks`} />
        <Stat label="Takeaways" value={fmt.int(sea.takeaways)} rank={sea.rank.takeaways} sub={`${fmt.int(sea.ints)} INT · ${fmt.int(sea.fum_rec)} FR`} />
        <Stat label="3rd-down conv. allowed" value={fmt.pct(sea.third_conv)} rank={sea.rank.third_conv} sub={`lg ${fmt.pct(L.third_conv)}`} />
      </div>
      <p className="source"><span className="src-tag">Source</span> {SRC.pbp}; pressures & missed tackles: {SRC.pfr}; blitz: {SRC.ftn}; points: {SRC.sched}. Ranks are among all 32 defenses, regular season.</p>

      <div className="grid two">
        <Panel kicker="What the numbers say" title="Five things to know" source={[SRC.pbp, SRC.pfr, SRC.ftn]}>
          <ol className="insights">{ins.map(i => <li key={i.k}><RankBadge rank={i.r} />{i.txt}</li>)}</ol>
        </Panel>
        <Panel kicker="League context" title="Where Seattle ranks, 1st to 32nd" source={[SRC.pbp, SRC.pfr]}>
          <RankLadder sea={sea} />
        </Panel>
      </div>
      <Panel kicker="All 32 defenses" title="Pass defense vs run defense (EPA per play allowed)" source={SRC.pbp}>
        <Scatter teams={team.teams} />
      </Panel>
    </div>
  )
}
