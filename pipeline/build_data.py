#!/usr/bin/env python3
"""
Seahawks Defense Explorer — data pipeline.

Downloads public nflverse releases, filters to the Seattle Seahawks defense,
computes metrics with league-rank context and writes static JSON to public/data/.

Usage:
    pip install pandas pyarrow requests
    python pipeline/build_data.py            # download (cached) + build
    python pipeline/build_data.py --refresh  # force re-download of current-season files

Every number in the app comes from these files. No manual edits.
"""
import json, math, os, sys, datetime as dt
from pathlib import Path
import urllib.request
import numpy as np
import pandas as pd

TEAM = "SEA"
SEASON = 2026
HIST = list(range(2013, 2026))
BASE = "https://github.com/nflverse/nflverse-data/releases/download"
ROOT = Path(__file__).resolve().parent
RAW = ROOT / "raw"
OUT = ROOT.parent / "public" / "data"
RAW.mkdir(exist_ok=True); OUT.mkdir(parents=True, exist_ok=True)
REFRESH = "--refresh" in sys.argv

SOURCES = {
    "pbp": f"{BASE}/pbp/play_by_play_{{y}}.parquet",
    "stats": f"{BASE}/stats_player/stats_player_week_{{y}}.parquet",
    "stats_reg": f"{BASE}/stats_player/stats_player_reg_{{y}}.parquet",
    "snaps": f"{BASE}/snap_counts/snap_counts_{{y}}.parquet",
    "pfr_def": f"{BASE}/pfr_advstats/advstats_week_def_{{y}}.parquet",
    "ftn": f"{BASE}/ftn_charting/ftn_charting_{{y}}.parquet",
    "roster": f"{BASE}/rosters/roster_{{y}}.parquet",
    "games": f"{BASE}/schedules/games.csv",
}

def fetch(kind, year=None):
    url = SOURCES[kind].format(y=year)
    dest = RAW / url.rsplit("/", 1)[1]
    current = (year == SEASON) or kind == "games"
    if not dest.exists() or (REFRESH and current):
        print("downloading", url)
        urllib.request.urlretrieve(url, dest)
    return pd.read_csv(dest, low_memory=False) if dest.suffix == ".csv" else pd.read_parquet(dest)

def r(x, n=3):
    if x is None: return None
    try:
        if isinstance(x, (float, np.floating)) and (math.isnan(x) or math.isinf(x)): return None
    except Exception: pass
    if isinstance(x, (np.integer,)): return int(x)
    if isinstance(x, (float, np.floating)): return round(float(x), n)
    return x

def clean(o):
    if isinstance(o, dict): return {k: clean(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)): return [clean(v) for v in o]
    if isinstance(o, (np.bool_,)): return bool(o)
    return r(o, 4)

def dump(name, obj):
    with open(OUT / name, "w") as f:
        json.dump(clean(obj), f, separators=(",", ":"))
    print("wrote", name, os.path.getsize(OUT / name) // 1024, "KB")

# ------------------------------------------------------------------ helpers
def plays_of(pbp):
    p = pbp[(pbp.season_type == "REG") & ((pbp["pass"] == 1) | (pbp["rush"] == 1)) & pbp.epa.notna() & pbp.defteam.notna()].copy()
    p["explosive"] = np.where(p["pass"] == 1, p.yards_gained >= 20, p.yards_gained >= 10)
    return p

def team_metrics(p, pbp_all, games, season):
    """Per-defense season metrics for every team."""
    g = p.groupby("defteam")
    out = pd.DataFrame({
        "plays": g.size(),
        "epa_play": g.epa.mean(),
        "success": g.success.mean(),
        "explosive_rate": g.explosive.mean(),
    })
    pa = p[p["pass"] == 1].groupby("defteam"); ru = p[p["rush"] == 1].groupby("defteam")
    out["pass_epa"] = pa.epa.mean(); out["rush_epa"] = ru.epa.mean()
    out["pass_success"] = pa.success.mean(); out["rush_success"] = ru.success.mean()
    db = p[p.qb_dropback == 1].groupby("defteam")
    out["dropbacks"] = db.size()
    out["sack_rate"] = db.sack.mean()
    out["hit_rate"] = db.apply(lambda d: ((d.qb_hit == 1) | (d.sack == 1)).mean())
    att = p[(p.pass_attempt == 1) & (p.sack != 1)]
    out["comp_pct"] = att.groupby("defteam").complete_pass.mean()
    out["ypa"] = att.groupby("defteam").yards_gained.mean()
    out["int_rate"] = att.groupby("defteam").interception.mean()
    out["ypc"] = p[(p.rush == 1)].groupby("defteam").yards_gained.mean()
    # takeaways on defensive scrimmage plays
    allp = pbp_all[(pbp_all.season_type == "REG") & pbp_all.defteam.notna() & (pbp_all.special_teams_play != 1)]
    out["ints"] = allp.groupby("defteam").interception.sum()
    out["fum_rec"] = allp.groupby("defteam").fumble_lost.sum()
    out["takeaways"] = out.ints + out.fum_rec
    out["sacks"] = p.groupby("defteam").sack.sum()
    t3 = p[p.down == 3]
    out["third_conv"] = t3.groupby("defteam").third_down_converted.sum() / (t3.groupby("defteam").third_down_converted.sum() + t3.groupby("defteam").third_down_failed.sum())
    # drives
    d = pbp_all[(pbp_all.season_type == "REG") & pbp_all.fixed_drive.notna() & pbp_all.posteam.notna() & pbp_all.defteam.notna()]
    drv = d.groupby(["game_id", "fixed_drive"]).agg(defteam=("defteam", "first"), res=("fixed_drive_result", "last"), minyl=("yardline_100", "min")).reset_index()
    drv = drv[~drv.res.isin(["Opp touchdown"]) & drv.res.notna()]
    dg = drv.groupby("defteam")
    out["drives"] = dg.size()
    out["td_drive_rate"] = dg.apply(lambda x: (x.res == "Touchdown").mean())
    out["score_drive_rate"] = dg.apply(lambda x: x.res.isin(["Touchdown", "Field goal"]).mean())
    rz = drv[drv.minyl <= 20]
    out["rz_td_rate"] = rz.groupby("defteam").apply(lambda x: (x.res == "Touchdown").mean())
    # games / points allowed
    gm = games[(games.season == season) & (games.game_type == "REG") & games.home_score.notna()]
    pts = pd.concat([gm[["home_team", "away_score"]].rename(columns={"home_team": "t", "away_score": "pa"}),
                     gm[["away_team", "home_score"]].rename(columns={"away_team": "t", "home_score": "pa"})])
    out["games"] = pts.groupby("t").size()
    out["pts_allowed_pg"] = pts.groupby("t").pa.mean()
    out["takeaways_pg"] = out.takeaways / out.games
    out["sacks_pg"] = out.sacks / out.games
    return out

# lower value = better defense?
LOWER_BETTER = {"epa_play", "success", "explosive_rate", "pass_epa", "rush_epa", "pass_success", "rush_success",
                "comp_pct", "ypa", "ypc", "third_conv", "td_drive_rate", "score_drive_rate", "rz_td_rate", "pts_allowed_pg",
                "pressure_epa"}
def ranks(df):
    rk = {}
    for c in df.columns:
        if df[c].dtype.kind not in "fi": continue
        asc = c in LOWER_BETTER
        rk[c] = df[c].rank(ascending=asc, method="min")
    return pd.DataFrame(rk)

def zone(yl):
    if yl > 80: return "Own 1-20"
    if yl > 60: return "Own 21-40"
    if yl > 40: return "Midfield"
    if yl > 20: return "SEA 40-21"
    return "Red Zone"
ZONES = ["Own 1-20", "Own 21-40", "Midfield", "SEA 40-21", "Red Zone"]

def dist(y):
    if y <= 2: return "1-2"
    if y <= 6: return "3-6"
    if y <= 10: return "7-10"
    return "11+"

def depth(a):
    if pd.isna(a): return None
    if a < 0: return "Behind LOS"
    if a < 10: return "0-9"
    if a < 20: return "10-19"
    return "20+"

# ------------------------------------------------------------------ load
games = fetch("games")
pbp = fetch("pbp", SEASON)
P = plays_of(pbp)
weeks_done = int(P.week.max())
ftn = fetch("ftn", SEASON)
# drop obviously corrupt charting values (e.g. 56 pass rushers) rather than whole rows
for c in ["n_pass_rushers", "n_blitzers", "n_defense_box"]:
    ftn[c] = pd.to_numeric(ftn[c], errors="coerce").where(lambda v: v.between(0, 11))
P = P.merge(ftn[["nflverse_game_id", "nflverse_play_id", "n_defense_box", "n_blitzers", "n_pass_rushers", "is_play_action", "is_screen_pass", "is_interception_worthy", "is_rpo", "is_motion"]],
            left_on=["game_id", "play_id"], right_on=["nflverse_game_id", "nflverse_play_id"], how="left")
pfr = fetch("pfr_def", SEASON)
stats = fetch("stats", SEASON)
snaps = fetch("snaps", SEASON)
roster = fetch("roster", SEASON)

# ------------------------------------------------------------------ team (season)
TM = team_metrics(P, pbp, games, SEASON)
# pressures (PFR, player-summed per team) per dropback; blitz & box (FTN)
TM["pressures"] = pfr.groupby("team").def_pressures.sum()
TM["pressure_rate"] = TM.pressures / TM.dropbacks
dbf = P[(P.qb_dropback == 1) & P.n_pass_rushers.between(1, 11)]
TM["blitz_rate"] = dbf.groupby("defteam").apply(lambda d: (d.n_blitzers > 0).mean())
TM["avg_rushers"] = dbf.groupby("defteam").n_pass_rushers.mean()
TM["avg_box"] = P[(P.rush == 1) & P.n_defense_box.notna() & (P.n_defense_box > 0)].groupby("defteam").n_defense_box.mean()
TM["missed_tackles"] = pfr.groupby("team").def_missed_tackles.sum()
TM["mtk_rate"] = TM.missed_tackles / (TM.missed_tackles + pfr.groupby("team").def_tackles_combined.sum())
LOWER_BETTER.update({"mtk_rate", "missed_tackles"})
RK = ranks(TM)

league = {c: TM[c].mean() for c in TM.columns if TM[c].dtype.kind in "fi"}
teams_table = []
for t, row in TM.iterrows():
    teams_table.append({"team": t, **{c: row[c] for c in TM.columns}, "rank": {c: RK.loc[t, c] for c in RK.columns}})

# ------------------------------------------------------------------ weekly
S = P[P.defteam == TEAM].copy()
gm = games[(games.season == SEASON) & ((games.home_team == TEAM) | (games.away_team == TEAM)) & (games.game_type == "REG")].copy()
weekly = []
lg_week = P.groupby("week").agg(epa=("epa", "mean"), success=("success", "mean"))
for _, g in gm.sort_values("week").iterrows():
    home = g.home_team == TEAM
    opp = g.away_team if home else g.home_team
    item = {"week": g.week, "date": g.gameday, "opp": opp, "home": bool(home), "game_id": g.game_id,
            "spread_line": g.spread_line, "stadium": g.stadium, "roof": g.roof}
    if pd.notna(g.home_score):
        us = g.home_score if home else g.away_score; them = g.away_score if home else g.home_score
        item.update({"pf": us, "pa": them, "result": "W" if us > them else ("L" if us < them else "T")})
        s = S[S.game_id == g.game_id]
        db = s[s.qb_dropback == 1]
        allg = pbp[(pbp.game_id == g.game_id) & (pbp.defteam == TEAM) & (pbp.special_teams_play != 1)]
        pf = pfr[(pfr.game_id == g.game_id) & (pfr.team == TEAM)]
        f = db[db.n_pass_rushers.between(1, 11)]
        item.update({
            "plays": len(s), "epa_play": s.epa.mean(), "success": s.success.mean(),
            "pass_epa": s[s["pass"] == 1].epa.mean(), "rush_epa": s[s.rush == 1].epa.mean(),
            "explosives": int(s.explosive.sum()), "explosive_rate": s.explosive.mean(),
            "sacks": int(s.sack.sum()), "sack_rate": db.sack.mean(), "pressures": pf.def_pressures.sum(),
            "pressure_rate": pf.def_pressures.sum() / max(len(db), 1),
            "takeaways": int(allg.interception.sum() + allg.fumble_lost.sum()),
            "ints": int(allg.interception.sum()), "fum_rec": int(allg.fumble_lost.sum()),
            "yards_allowed": int(s.yards_gained.sum()), "pass_yards": int(s[s["pass"] == 1].yards_gained.sum()), "rush_yards": int(s[s.rush == 1].yards_gained.sum()),
            "third_att": int(((s.down == 3) & ((s.third_down_converted == 1) | (s.third_down_failed == 1))).sum()),
            "third_conv": int(s[s.down == 3].third_down_converted.sum()),
            "blitz_rate": (f.n_blitzers > 0).mean() if len(f) else None,
            "league_epa_week": lg_week.epa.get(g.week), "league_success_week": lg_week.success.get(g.week),
            "opp_qb": s[s.passer_player_name.notna()].passer_player_name.value_counts().index[0] if s.passer_player_name.notna().any() else None,
            "opp_off_epa_season": None,
        })
        # opponent offense season EPA/play (excluding vs SEA) for context
        oo = P[(P.posteam == opp) & (P.defteam != TEAM)]
        item["opp_off_epa_season"] = oo.epa.mean()
        item["epa_vs_opp_norm"] = s.epa.mean() - oo.epa.mean()
    weekly.append(item)

# ------------------------------------------------------------------ plays (SEA defense)
def ptype(row):
    if row.sack == 1: return "Sack"
    if row.qb_scramble == 1: return "Scramble"
    if row["pass"] == 1: return "Pass"
    return "Run"
S = S.sort_values(["week", "play_id"])
plays = []
for _, x in S.iterrows():
    plays.append([
        int(x.week), x.posteam, int(x.qtr), int(x.down) if pd.notna(x.down) else 0, int(x.ydstogo), int(x.yardline_100),
        ptype(x), int(x.yards_gained) if pd.notna(x.yards_gained) else 0, r(x.epa, 3), int(x.success) if pd.notna(x.success) else 0,
        x.pass_location if pd.notna(x.pass_location) else None, r(x.air_yards, 0) if pd.notna(x.air_yards) else None,
        x.run_location if pd.notna(x.run_location) else None, x.run_gap if pd.notna(x.run_gap) else None,
        int(x.interception == 1), int(x.fumble_lost == 1), int(x.touchdown == 1), int(x.explosive),
        x.time if pd.notna(x.time) else "", (x.desc or "")[:220],
        int(x.n_pass_rushers) if pd.notna(x.n_pass_rushers) and x.n_pass_rushers > 0 else None, int(x.n_blitzers) if pd.notna(x.n_blitzers) else None,
        int(x.n_defense_box) if pd.notna(x.n_defense_box) and x.n_defense_box > 0 else None, int(bool(x.is_play_action)) if pd.notna(x.is_play_action) else None,
        r(x.wpa, 3), int(x.shotgun) if pd.notna(x.shotgun) else 0,
    ])
PLAY_COLS = ["week", "opp", "qtr", "down", "togo", "yl100", "type", "yards", "epa", "success", "pass_loc", "air", "run_loc", "run_gap",
             "int", "fum", "td", "explosive", "clock", "desc", "rushers", "blitzers", "box", "pa", "wpa", "shotgun"]

# league baseline cube for play explorer: (down, dist, zone, qtr, kind)
L = P[P.defteam != TEAM].copy()
def cube(df):
    df = df.copy()
    df["d"] = df.down.fillna(0).astype(int)
    df["dist"] = df.ydstogo.apply(dist); df["z"] = df.yardline_100.apply(zone)
    df["q"] = df.qtr.clip(upper=5).astype(int); df["k"] = np.where(df["pass"] == 1, "P", "R")
    g = df.groupby(["d", "dist", "z", "q", "k"]).agg(n=("epa", "size"), epa=("epa", "sum"), succ=("success", "sum"), expl=("explosive", "sum")).reset_index()
    return g.values.tolist()
league_cube = cube(L)

# ------------------------------------------------------------------ heatmaps (pass depth x direction, field zones)
def pass_grid(df):
    a = df[(df.pass_attempt == 1) & (df.sack != 1) & df.pass_location.notna() & df.air_yards.notna()].copy()
    a["dep"] = a.air_yards.apply(depth)
    g = a.groupby(["dep", "pass_location"]).agg(att=("epa", "size"), epa=("epa", "mean"), comp=("complete_pass", "mean"), yds=("yards_gained", "mean"), ints=("interception", "sum"), tds=("touchdown", "sum")).reset_index()
    return g.to_dict("records")
heat = {"sea": pass_grid(S), "league": pass_grid(L)}
for name, df in [("sea", S), ("league", L)]:
    df = df.copy(); df["z"] = df.yardline_100.apply(zone)
    heat[name + "_zones"] = df.groupby(["z"]).agg(n=("epa", "size"), epa=("epa", "mean"), success=("success", "mean")).reset_index().to_dict("records")
    df["dn"] = df.down.fillna(0).astype(int)
    heat[name + "_zone_down"] = df[df.dn > 0].groupby(["z", "dn"]).agg(n=("epa", "size"), epa=("epa", "mean"), success=("success", "mean")).reset_index().to_dict("records")
    ru = df[(df.rush == 1) & df.run_location.notna()].copy()
    ru["lane"] = ru.apply(lambda x: x.run_location if x.run_location == "middle" else f"{x.run_location}_{x.run_gap}", axis=1)
    heat[name + "_runs"] = ru.groupby("lane").agg(n=("epa", "size"), epa=("epa", "mean"), ypc=("yards_gained", "mean"), success=("success", "mean")).reset_index().to_dict("records")

# ------------------------------------------------------------------ blitz lab (FTN)
def by_rush(df):
    d = df[(df.qb_dropback == 1) & df.n_pass_rushers.between(1, 11) & df.n_blitzers.notna()].copy()
    d["rushers"] = d.n_pass_rushers.clip(3, 7).astype(int)
    d["blitz"] = d.n_blitzers > 0
    res = {"by_rushers": d.groupby("rushers").agg(n=("epa", "size"), epa=("epa", "mean"), sack=("sack", "mean"), success=("success", "mean")).reset_index().to_dict("records"),
           "by_blitz": d.groupby("blitz").agg(n=("epa", "size"), epa=("epa", "mean"), sack=("sack", "mean"), success=("success", "mean")).reset_index().to_dict("records")}
    pa = d[d.is_play_action.notna()]
    res["by_play_action"] = pa.groupby("is_play_action").agg(n=("epa", "size"), epa=("epa", "mean"), success=("success", "mean")).reset_index().to_dict("records")
    sc = d[d.is_screen_pass.notna()]
    res["by_screen"] = sc.groupby("is_screen_pass").agg(n=("epa", "size"), epa=("epa", "mean"), success=("success", "mean")).reset_index().to_dict("records")
    rb = df[(df.rush == 1) & (df.n_defense_box > 0)].copy()
    rb["box"] = rb.n_defense_box.clip(5, 8).astype(int)
    res["by_box"] = rb.groupby("box").agg(n=("epa", "size"), epa=("epa", "mean"), ypc=("yards_gained", "mean"), success=("success", "mean")).reset_index().to_dict("records")
    res["int_worthy"] = int(d.is_interception_worthy.fillna(False).sum()); res["ints"] = int(d.interception.sum()); res["dropbacks"] = len(d)
    return res
blitz = {"sea": by_rush(S), "league": by_rush(L)}

# ------------------------------------------------------------------ drives (signature viz)
D = pbp[(pbp.defteam == TEAM) & pbp.fixed_drive.notna() & (pbp.season_type == "REG")]
drives = []
for (gid, dn), d in D.groupby(["game_id", "fixed_drive"]):
    d = d.sort_values("play_id")
    sc = d[(d["pass"] == 1) | (d.rush == 1)]
    if sc.empty: continue
    res = d.fixed_drive_result.dropna().iloc[-1] if d.fixed_drive_result.notna().any() else None
    if res == "Opp touchdown": res = "Defensive TD"
    start = int(sc.yardline_100.iloc[0])
    endp = sc.iloc[-1]
    end_yl = int(endp.yardline_100 - (endp.yards_gained if pd.notna(endp.yards_gained) else 0))
    if res == "Touchdown": end_yl = 0
    end_yl = max(0, min(100, end_yl))
    drives.append({"week": int(d.week.iloc[0]), "opp": d.posteam.iloc[0], "qtr": int(sc.qtr.iloc[0]), "start": start, "end": end_yl,
                   "plays": len(sc), "epa": sc.epa.sum(), "result": res, "clock": sc.time.iloc[0]})

# ------------------------------------------------------------------ players
sea_stats = stats[(stats.team == TEAM) & (stats.season_type == "REG")]
def_cols = ["def_tackles_solo", "def_tackle_assists", "def_tackles_with_assist", "def_tackles_for_loss", "def_sacks", "def_qb_hits", "def_interceptions",
            "def_pass_defended", "def_fumbles_forced", "def_tds", "fumble_recovery_opp"]
ss = sea_stats.groupby(["player_id", "player_display_name", "position", "position_group"])[def_cols].sum().reset_index()
ss = ss[ss.position_group.isin(["DL", "LB", "DB"]) | (ss[def_cols].sum(axis=1) > 0)]
ros = roster[roster.team == TEAM].sort_values("week").groupby("gsis_id").last().reset_index()
pid_map = dict(zip(ros.gsis_id, ros.pfr_id)); jersey = dict(zip(ros.gsis_id, ros.jersey_number))
yrs = dict(zip(ros.gsis_id, ros.years_exp)); college = dict(zip(ros.gsis_id, ros.college)); dpos = dict(zip(ros.gsis_id, ros.depth_chart_position))
pf_sea = pfr[pfr.team == TEAM]
sn = snaps[(snaps.team == TEAM) & (snaps.game_type == "REG")].copy()
team_def_snaps = sn.groupby("game_id").apply(lambda d: (d.defense_snaps / d.defense_pct.replace(0, np.nan)).median()).sum()
pfr_lg = pfr.groupby("pfr_player_id").agg(press=("def_pressures", "sum"), tgt=("def_targets", "sum"), mt=("def_missed_tackles", "sum"), tk=("def_tackles_combined", "sum"))
def rating(att, cmp, yds, td, ints):
    if not att: return None
    c = lambda v: max(0, min(2.375, v))
    a = c((cmp / att - .3) * 5); b = c((yds / att - 3) * .25); cc = c(td / att * 20); d = c(2.375 - ints / att * 25)
    return (a + b + cc + d) / 6 * 100
players = []
for _, x in ss.iterrows():
    pid = pid_map.get(x.player_id)
    adv = pf_sea[pf_sea.pfr_player_id == pid] if isinstance(pid, str) else pf_sea.iloc[0:0]
    sp = sn[sn.pfr_player_id == pid] if isinstance(pid, str) else sn.iloc[0:0]
    wk = sea_stats[sea_stats.player_id == x.player_id].sort_values("week")
    tk = adv.def_tackles_combined.sum(); mt = adv.def_missed_tackles.sum()
    tgt = adv.def_targets.sum(); cmp = adv.def_completions_allowed.sum(); yds = adv.def_yards_allowed.sum(); td = adv.def_receiving_td_allowed.sum(); ints_c = adv.def_ints.sum()
    weekly_p = []
    for w in sorted(set(wk.week) | set(sp.week) | set(adv.week)):
        a = adv[adv.week == w]; s_ = sp[sp.week == w]; k = wk[wk.week == w]
        weekly_p.append({"week": int(w), "snaps": s_.defense_snaps.sum(), "snap_pct": s_.defense_pct.max() if len(s_) else None,
                         "tackles": (k.def_tackles_solo.sum() + k.def_tackle_assists.sum()), "pressures": a.def_pressures.sum() if len(a) else None,
                         "sacks": k.def_sacks.sum(), "targets": a.def_targets.sum() if len(a) else None})
    players.append({
        "id": x.player_id, "name": x.player_display_name, "pos": dpos.get(x.player_id) or x.position, "group": x.position_group,
        "jersey": jersey.get(x.player_id), "exp": yrs.get(x.player_id), "college": college.get(x.player_id),
        "games": int(wk.week.nunique()),
        "tackles": int(x.def_tackles_solo + x.def_tackle_assists), "solo": int(x.def_tackles_solo), "tfl": x.def_tackles_for_loss,
        "sacks": x.def_sacks, "qb_hits": int(x.def_qb_hits), "ints": int(x.def_interceptions), "pd": int(x.def_pass_defended),
        "ff": int(x.def_fumbles_forced), "fr": int(x.fumble_recovery_opp), "def_td": int(x.def_tds),
        "pressures": adv.def_pressures.sum() if len(adv) else None, "hurries": adv.def_times_hurried.sum() if len(adv) else None,
        "blitzes": adv.def_times_blitzed.sum() if len(adv) else None,
        "missed_tackles": mt if len(adv) else None, "mtk_pct": (mt / (tk + mt)) if (tk + mt) else None,
        "targets": tgt if len(adv) else None, "cmp_allowed": cmp, "yds_allowed": yds, "td_allowed": td,
        "rating_allowed": rating(tgt, cmp, yds, td, ints_c), "yds_per_tgt": (yds / tgt) if tgt else None,
        "snaps": sp.defense_snaps.sum(), "snap_share": sp.defense_snaps.sum() / team_def_snaps if team_def_snaps else None,
        "weekly": weekly_p,
    })
players = [p for p in players if (p["snaps"] or 0) > 0 or p["tackles"] > 0]
players.sort(key=lambda p: -(p["snaps"] or 0))
# league percentile context for pressures / missed tackle% among players with volume
lg_press = pfr_lg.press.values
for p in players:
    if p["pressures"] is not None and p["group"] in ("DL", "LB"):
        p["pressures_pctile"] = float((lg_press < p["pressures"]).mean())

# ------------------------------------------------------------------ history (Legion of Boom vs now)
hist = []; pace = {}
first_n = len([w for w in weekly if "epa_play" in w])
for y in HIST + [SEASON]:
    pb = pbp if y == SEASON else fetch("pbp", y)
    pp = plays_of(pb)
    tm = team_metrics(pp, pb, games, y); rk = ranks(tm)
    row = {"season": y, **{c: tm.loc[TEAM, c] for c in tm.columns}, "rank": {c: rk.loc[TEAM, c] for c in rk.columns},
           "league": {c: tm[c].mean() for c in tm.columns if tm[c].dtype.kind in "fi"}}
    sp_ = pp[pp.defteam == TEAM]
    gids = sp_.drop_duplicates("game_id").sort_values(["week"]).game_id.tolist()
    cum = []; s_epa = 0; s_n = 0
    for i, gid in enumerate(gids):
        e = sp_[sp_.game_id == gid].epa
        s_epa += e.sum(); s_n += len(e)
        cum.append({"g": i + 1, "epa": e.mean(), "cum": s_epa / s_n})
    pace[y] = cum
    # through same number of games as 2026 so far
    sub = sp_[sp_.game_id.isin(gids[:first_n])]
    row["thru_n"] = {"games": first_n, "epa_play": sub.epa.mean(), "success": sub.success.mean()}
    gm_ = games[(games.season == y) & (games.game_type != "PRE") & ((games.home_team == TEAM) | (games.away_team == TEAM)) & games.home_score.notna()]
    w = ((gm_.home_team == TEAM) & (gm_.home_score > gm_.away_score)) | ((gm_.away_team == TEAM) & (gm_.away_score > gm_.home_score))
    reg = gm_.game_type == "REG"
    row["record"] = f"{int((w & reg).sum())}-{int((~w & reg & (gm_.home_score != gm_.away_score)).sum())}" + (f"-{int((reg & (gm_.home_score == gm_.away_score)).sum())}" if (reg & (gm_.home_score == gm_.away_score)).any() else "")
    hist.append(row)
    print("history", y, row["record"], round(row["epa_play"], 3))

# 2013 Legion of Boom leaders
s13 = fetch("stats_reg", 2013)
s13 = s13[(s13.recent_team if "recent_team" in s13.columns else s13.team) == TEAM] if True else s13
s13 = s13[s13.position_group.isin(["DL", "LB", "DB"])].copy()
s13["tackles"] = s13.def_tackles_solo + s13.def_tackle_assists
lob = s13.sort_values("tackles", ascending=False)[["player_display_name", "position", "games", "tackles", "def_sacks", "def_interceptions", "def_pass_defended", "def_fumbles_forced", "def_tds"]].head(14)
lob = lob.rename(columns={"player_display_name": "name", "position": "pos", "def_sacks": "sacks", "def_interceptions": "ints", "def_pass_defended": "pd", "def_fumbles_forced": "ff", "def_tds": "def_td"}).to_dict("records")
cur_leaders = [{"name": p["name"], "pos": p["pos"], "games": p["games"], "tackles": p["tackles"], "sacks": p["sacks"], "ints": p["ints"], "pd": p["pd"], "ff": p["ff"], "def_td": p["def_td"]} for p in sorted(players, key=lambda p: -p["tackles"])[:14]]

# ------------------------------------------------------------------ meta
done = [w for w in weekly if "result" in w]
wins = sum(w["result"] == "W" for w in done); losses = sum(w["result"] == "L" for w in done)
meta = {
    "team": TEAM, "season": SEASON, "built_at": dt.datetime.now(dt.timezone.utc).isoformat(timespec="minutes"),
    "pbp_through": str(pbp.game_date.max()), "pbp_week_max": weeks_done, "sea_games": len(done), "record": f"{wins}-{losses}",
    "ftn_pulled": str(ftn.date_pulled.max()) if "date_pulled" in ftn else None,
    "sources": [
        {"name": "nflverse play-by-play (nflfastR)", "file": f"pbp/play_by_play_{SEASON}.parquet", "url": f"{BASE}/pbp/play_by_play_{SEASON}.parquet", "used": "EPA, success rate, explosives, sacks, takeaways, drives, play explorer, heatmaps, history"},
        {"name": "nflverse player stats", "file": f"stats_player/stats_player_week_{SEASON}.parquet", "url": f"{BASE}/stats_player/stats_player_week_{SEASON}.parquet", "used": "tackles, TFL, sacks, QB hits, INTs, PDs, forced fumbles"},
        {"name": "Pro Football Reference advanced defense (via nflverse)", "file": f"pfr_advstats/advstats_week_def_{SEASON}.parquet", "url": f"{BASE}/pfr_advstats/advstats_week_def_{SEASON}.parquet", "used": "pressures, hurries, blitzes, missed tackles, coverage targets / yards / rating allowed"},
        {"name": "Pro Football Reference snap counts (via nflverse)", "file": f"snap_counts/snap_counts_{SEASON}.parquet", "url": f"{BASE}/snap_counts/snap_counts_{SEASON}.parquet", "used": "defensive snaps & snap share"},
        {"name": "FTN Data charting (via nflverse, CC-BY-SA 4.0)", "file": f"ftn_charting/ftn_charting_{SEASON}.parquet", "url": f"{BASE}/ftn_charting/ftn_charting_{SEASON}.parquet", "used": "pass rushers, blitzers, box count, play action, screens, interception-worthy throws"},
        {"name": "nflverse rosters", "file": f"rosters/roster_{SEASON}.parquet", "url": f"{BASE}/rosters/roster_{SEASON}.parquet", "used": "positions, jersey numbers, experience, ID mapping"},
        {"name": "nflverse schedules (Lee Sharpe)", "file": "schedules/games.csv", "url": f"{BASE}/schedules/games.csv", "used": "results, scores, points allowed, opponents"},
        {"name": "nflverse historical play-by-play & player stats", "file": "pbp/play_by_play_{2013..2025}.parquet, stats_player/stats_player_reg_2013.parquet", "url": f"{BASE}/pbp", "used": "Legion of Boom vs 2026 comparison"},
    ],
}
dump("meta.json", meta)
dump("team.json", {"sea": teams_table[[t["team"] for t in teams_table].index(TEAM)], "league": league, "teams": teams_table})
dump("weekly.json", weekly)
dump("plays.json", {"cols": PLAY_COLS, "rows": plays, "league_cube": {"cols": ["down", "dist", "zone", "qtr", "kind", "n", "epa_sum", "succ_sum", "expl_sum"], "rows": league_cube}})
dump("heat.json", heat)
dump("blitz.json", blitz)
dump("drives.json", drives)
dump("players.json", players)
dump("history.json", {"seasons": hist, "pace": pace, "lob_leaders": lob, "cur_leaders": cur_leaders})
# single bundle the site loads in one request (individual files kept for easy reuse)
bundle = {}
for n in ["meta", "team", "weekly", "plays", "heat", "blitz", "drives", "players", "history"]:
    bundle[n] = json.load(open(OUT / f"{n}.json"))
with open(OUT / "all.json", "w") as f:
    json.dump(bundle, f, separators=(",", ":"))
print("wrote all.json", os.path.getsize(OUT / "all.json") // 1024, "KB")
print("done. SEA", meta["record"], "through week", weeks_done)
