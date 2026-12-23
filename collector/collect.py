"""Find new posts, wait for each three-hour mark, read it, and stop.

A run looks 70 minutes ahead. GitHub may start a scheduled run late, and this
gives every mark at least one earlier run that is already waiting for it.
"""
from concurrent.futures import ThreadPoolExecutor
import subprocess
import sys
import time

import feed
import sources
from core import (AUTOMATIC, ROOT, WINDOW, add_reading, due, explain_gaps, kst, load, merge, publish, save, settled)

LOOKAHEAD = 70 * 60
MAX_RUN = 150 * 60
REFRESH = 15 * 60
OFFSETS = [-120, 0, 60, 120, 180, 240, 285]     # a safety read, the mark itself, then retries only if needed


def note(status, name, ok, detail=""):
    row = status.setdefault("sources", {}).setdefault(name, {})
    row.update(ok=ok, checked=kst(time.time()), detail=detail)
    if ok:
        row["last_ok"] = row["checked"]
    print(row["checked"], name, "ok" if ok else "FAILED", detail, flush=True)


def save_cover(item, pictures):
    file = ROOT / "site" / "tiktok" / (item["id"][3:] + ".webp")
    if file.exists() or not pictures:
        return
    try:
        request = sources.Request(pictures[0], headers={"User-Agent": sources.AGENT})
        with sources.urlopen(request, timeout=15) as response:
            body = response.read(3_000_000)
        if response.headers.get_content_type().startswith("image/") and len(body) > 200:
            file.write_bytes(body)
    except OSError:
        pass                                      # a cover is decoration, never a reason to stop


def discover(posts, status):
    now = time.time()
    known = {p["id"]: p for p in posts}
    try:
        found = sources.youtube_posts(known)
        added = merge(posts, found, now)
        note(status, "youtube_posts", True, f"{len(found)} listed, {len(added)} new")
    except Exception as error:                    # one platform never stops the other
        note(status, "youtube_posts", False, f"{type(error).__name__}: {error}"[:200])
    try:
        rows = sources.tiktok_listing()
        added = {p["id"] for p in merge(posts, [r[0] for r in rows], now)}
        for item, _, pictures in rows:
            if item["id"] in added:
                save_cover(item, pictures)
        note(status, "tiktok_posts", True, f"{len(rows)} listed, {len(added)} new")
    except Exception as error:
        note(status, "tiktok_posts", False, f"{type(error).__name__}: {error}"[:200])


def read(posts, status):
    groups = {"youtube": [p for p in posts if p["id"].startswith("yt:")],
              "tiktok": [p for p in posts if p["id"].startswith("tt:")]}
    readers = {"youtube": sources.youtube_counts, "tiktok": sources.tiktok_counts}
    def one(name):
        try:
            return readers[name](groups[name]), time.time(), ""
        except Exception as error:
            return {}, time.time(), f"{type(error).__name__}: {error}"[:200]
    names = [n for n in groups if groups[n]]
    with ThreadPoolExecutor(2) as pool:
        for name, (counts, when, problem) in zip(names, pool.map(one, names)):
            hits = 0
            for post in groups[name]:
                post["tries"] = post.get("tries", 0) + 1
                hits += add_reading(post, when, counts.get(post["id"], {}), post["url"])
            note(status, name + "_counts", hits == len(groups[name]), problem or f"{hits}/{len(groups[name])} read")


def store(posts, status, message):
    now = time.time()
    explain_gaps(posts, now)
    status["updated"] = kst(now)
    save("data/posts.json", posts)
    save("data/status.json", status)
    feed.build()
    publish(message)


def waiting(posts, now, until):
    return [p for p in posts if p["kind"] in AUTOMATIC and not settled(p)
            and due(p) + WINDOW > now and due(p) - WINDOW < until]


def next_slot(post, after):
    return next((due(post) + o for o in OFFSETS if due(post) + o > after), None)


def main():
    began = time.time()
    posts, status = load("data/posts.json", []), load("data/status.json", {})
    discover(posts, status)
    store(posts, status, "Check for new posts")
    refreshed, read_at = time.time(), {}
    while time.time() - began < MAX_RUN:
        now = time.time()
        queue = waiting(posts, now, now + LOOKAHEAD)
        if not queue:
            break
        slots = {}
        for post in queue:
            last = read_at.get(post["id"])
            # Joined in the middle of a window: read at once, then follow the slots.
            slots[post["id"]] = now if last is None and now > due(post) else next_slot(post, last or now)
        times = [s for s in slots.values() if s]
        if not times:
            break
        wake = min(times)
        if wake - now > 60 and now - refreshed > REFRESH:
            discover(posts, status)
            refreshed = time.time()
            continue
        if wake > now:
            time.sleep(min(wake - now, 60 if wake - now > 90 else wake - now))
            if time.time() < wake - .5:
                continue
        now = time.time()
        batch = [p for p in queue if slots[p["id"]] and slots[p["id"]] <= now + 20]
        read(batch, status)
        for post in batch:
            read_at[post["id"]] = max(time.time(), slots[post["id"]])
        if any(settled(p) for p in batch) or not waiting(posts, time.time(), time.time() + 60):
            store(posts, status, "Record 3-hour readings")
    store(posts, status, "Record 3-hour readings")


if __name__ == "__main__":
    sys.path.insert(0, str(ROOT / "collector"))
    main()
