export const C = { navy: '#002244', navy2: '#0b2f57', green: '#69BE28', grey: '#A5ACAF', ink: '#e8eef5', coral: '#FF6B57', gold: '#F2C14E', blue: '#4FA3FF' }
export const fmt = {
  epa: v => v == null ? '—' : (v > 0 ? '+' : '') + v.toFixed(3),
  epa2: v => v == null ? '—' : (v > 0 ? '+' : '') + v.toFixed(2),
  pct: (v, d = 1) => v == null ? '—' : (v * 100).toFixed(d) + '%',
  num: (v, d = 0) => v == null ? '—' : Number(v).toFixed(d),
  int: v => v == null ? '—' : Math.round(v).toLocaleString(),
}
export const ord = n => { if (n == null) return '—'; const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]) }
export const rankClass = r => r == null ? '' : r <= 5 ? 'elite' : r <= 10 ? 'good' : r <= 22 ? 'mid' : 'bad'
export const TEAM_NAMES = { ARI: 'Cardinals', ATL: 'Falcons', BAL: 'Ravens', BUF: 'Bills', CAR: 'Panthers', CHI: 'Bears', CIN: 'Bengals', CLE: 'Browns', DAL: 'Cowboys', DEN: 'Broncos', DET: 'Lions', GB: 'Packers', HOU: 'Texans', IND: 'Colts', JAX: 'Jaguars', KC: 'Chiefs', LA: 'Rams', LAC: 'Chargers', LV: 'Raiders', MIA: 'Dolphins', MIN: 'Vikings', NE: 'Patriots', NO: 'Saints', NYG: 'Giants', NYJ: 'Jets', PHI: 'Eagles', PIT: 'Steelers', SEA: 'Seahawks', SF: '49ers', TB: 'Buccaneers', TEN: 'Titans', WAS: 'Commanders' }
export const zoneOf = yl => yl > 80 ? 'Own 1-20' : yl > 60 ? 'Own 21-40' : yl > 40 ? 'Midfield' : yl > 20 ? 'SEA 40-21' : 'Red Zone'
export const distOf = y => y <= 2 ? '1-2' : y <= 6 ? '3-6' : y <= 10 ? '7-10' : '11+'
export const ZONES = ['Own 1-20', 'Own 21-40', 'Midfield', 'SEA 40-21', 'Red Zone']
export const DISTS = ['1-2', '3-6', '7-10', '11+']
// diverging color for EPA allowed (negative = good for defense = green)
export function epaColor(v, span = 0.4) {
  if (v == null || isNaN(v)) return '#1b3a5c'
  const t = Math.max(-1, Math.min(1, v / span))
  if (t < 0) { const a = -t; return mix('#16385e', '#69BE28', a) }
  return mix('#16385e', '#FF6B57', t)
}
export function mix(a, b, t) {
  const pa = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16))
  return '#' + pa.map((x, i) => Math.round(x + (pb[i] - x) * t).toString(16).padStart(2, '0')).join('')
}
export const METRICS = [
  { k: 'epa_play', l: 'EPA / play allowed', f: v => fmt.epa(v), src: 'pbp' },
  { k: 'success', l: 'Success rate allowed', f: v => fmt.pct(v), src: 'pbp' },
  { k: 'pass_epa', l: 'Pass EPA / play', f: v => fmt.epa(v), src: 'pbp' },
  { k: 'rush_epa', l: 'Rush EPA / play', f: v => fmt.epa(v), src: 'pbp' },
  { k: 'explosive_rate', l: 'Explosive play rate', f: v => fmt.pct(v), src: 'pbp' },
  { k: 'ypa', l: 'Yards / pass attempt', f: v => fmt.num(v, 2), src: 'pbp' },
  { k: 'ypc', l: 'Yards / carry', f: v => fmt.num(v, 2), src: 'pbp' },
  { k: 'third_conv', l: '3rd-down conversion %', f: v => fmt.pct(v), src: 'pbp' },
  { k: 'score_drive_rate', l: 'Drives ending in points', f: v => fmt.pct(v), src: 'pbp' },
  { k: 'td_drive_rate', l: 'Drives ending in TD', f: v => fmt.pct(v), src: 'pbp' },
  { k: 'rz_td_rate', l: 'Red-zone TD % (drives)', f: v => fmt.pct(v), src: 'pbp' },
  { k: 'pts_allowed_pg', l: 'Points allowed / game', f: v => fmt.num(v, 1), src: 'schedules' },
  { k: 'pressure_rate', l: 'Pressures / dropback', f: v => fmt.pct(v), src: 'PFR' },
  { k: 'sack_rate', l: 'Sack rate', f: v => fmt.pct(v), src: 'pbp' },
  { k: 'hit_rate', l: 'QB hit + sack rate', f: v => fmt.pct(v), src: 'pbp' },
  { k: 'takeaways', l: 'Takeaways', f: v => fmt.int(v), src: 'pbp' },
  { k: 'int_rate', l: 'INT rate', f: v => fmt.pct(v, 1), src: 'pbp' },
  { k: 'mtk_rate', l: 'Missed-tackle rate', f: v => fmt.pct(v), src: 'PFR' },
  { k: 'blitz_rate', l: 'Blitz rate (FTN, any blitzer)', f: v => fmt.pct(v), src: 'FTN', neutral: true },
]
export const SRC = {
  pbp: 'nflverse play-by-play 2026 (nflfastR EPA model)',
  pfr: 'Pro Football Reference advanced defense via nflverse',
  ftn: 'FTN Data charting via nflverse (CC-BY-SA 4.0)',
  snaps: 'PFR snap counts via nflverse',
  stats: 'nflverse player stats 2026',
  sched: 'nflverse schedules (games.csv)',
  hist: 'nflverse play-by-play 2013–2026',
}
