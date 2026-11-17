"""Merge tracks rows that share one file_path. Keeper = row whose title best
matches the file name (>= 0.6 similarity), else the oldest row (the download
that actually created the file). Playlist entries move to the keeper."""
import sqlite3, os, re, sys, csv, unicodedata
from difflib import SequenceMatcher

DB, APPLY, CSV = sys.argv[1], "--apply" in sys.argv, sys.argv[2]

def norm(s):
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "", s.lower())

c = sqlite3.connect(DB, timeout=60)
groups = c.execute("select file_path from tracks group by file_path having count(*)>1").fetchall()
plan, removed = [], []
SOURCES = {}
for (path,) in groups:
    rows = c.execute("select t.id, t.title, coalesce(a.name,''), t.media_type from tracks t left join artists a on a.id=t.artist_id where t.file_path=? order by t.id", (path,)).fetchall()
    # Ground truth: the title yt-dlp embedded in the file's metadata
    embedded = ""
    try:
        import subprocess, json as _j
        out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format_tags=title", "-of", "json", path],
                             capture_output=True, text=True, timeout=30).stdout
        embedded = (_j.loads(out or "{}").get("format", {}).get("tags", {}) or {}).get("title", "") or ""
    except Exception:
        pass
    if embedded:
        cmp = lambda r: SequenceMatcher(None, (r[1] or "").lower(), embedded.lower()).ratio()
        source = "embedded"
    else:
        stem = os.path.splitext(os.path.basename(path))[0]
        name_part = stem.split(" - ", 1)[1] if " - " in stem else stem
        cmp = lambda r: SequenceMatcher(None, norm(r[1]), norm(name_part)).ratio()
        source = "filename"
    scored = [(cmp(r), r) for r in rows]
    best = max(scored, key=lambda x: (x[0], -x[1][0]))
    keep = best[1] if best[0] >= 0.6 else rows[0]
    SOURCES[source] = SOURCES.get(source, 0) + 1
    drop = [r for r in rows if r[0] != keep[0]]
    plan.append((keep, drop, round(best[0], 2), path, embedded if best[0] < 0.6 else None))
    removed += [(r[0], r[1], r[2], r[3], keep[0], os.path.basename(path)) for r in drop]

by_rule = sum(1 for k, d, s, p, _ in plan if s >= 0.6)
print("title source:", SOURCES)
print(f"groups {len(plan)}; keeper by title match: {by_rule}, by oldest row: {len(plan)-by_rule}; rows to remove: {len(removed)}")
for keep, drop, s, p, _ in plan[:4] + plan[-3:]:
    print(f"  keep {keep[0]} {keep[1][:45]!r} (match {s}) | drop {[d[0] for d in drop][:6]} | {os.path.basename(p)[:50]}")

if not APPLY:
    sys.exit(0)

with c:
    renamed = 0
    for keep, drop, _, _, rename_to in plan:
        if rename_to:
            c.execute("update tracks set title=? where id=?", (rename_to, keep[0])); renamed += 1
        ids = [d[0] for d in drop]
        q = ",".join("?" * len(ids))
        c.execute(f"update playlist_tracks set track_id=? where track_id in ({q})", [keep[0], *ids])
        # same playlist now listing the keeper twice -> keep the first slot
        c.execute("""delete from playlist_tracks where track_id=? and id not in (
                       select min(id) from playlist_tracks where track_id=? group by playlist_id)""", (keep[0], keep[0]))
        # (user_activity has no rows for these tracks; merge anyway for safety)
        for (uid, pc) in c.execute(f"select user_id, sum(play_count) from user_activity where track_id in ({q}) group by user_id", ids).fetchall():
            if c.execute("select 1 from user_activity where user_id=? and track_id=?", (uid, keep[0])).fetchone():
                c.execute("update user_activity set play_count=play_count+? where user_id=? and track_id=?", (pc, uid, keep[0]))
            else:
                c.execute("insert into user_activity (user_id, track_id, play_count, last_played_at) values (?,?,?,datetime('now'))", (uid, keep[0], pc))
        c.execute(f"delete from user_activity where track_id in ({q})", ids)
        c.execute(f"delete from tracks where id in ({q})", ids)
with open(CSV, "w", newline="") as f:
    w = csv.writer(f); w.writerow(["removed_id", "title", "artist", "media_type", "kept_id", "file"]); w.writerows(removed)
left = c.execute("select count(*) from (select file_path from tracks group by file_path having count(*)>1)").fetchone()[0]
orphans = c.execute("select count(*) from playlist_tracks where track_id not in (select id from tracks)").fetchone()[0]
print(f"renamed {renamed} keepers to their embedded title")
print(f"APPLIED. duplicate paths left: {left}; orphan playlist entries: {orphans}; list saved to {CSV}")
