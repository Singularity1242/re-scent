"""Three-hour readings. Find posts, wait for the mark, copy two numbers, stop.

The outside timer starts a run at minute 56 of each hour in RUN_HOURS (KST), just before the full hour, when most marks fall.
A run reads the marks that come before the next run and ends. With none, it is over in under a minute.
"""
from datetime import datetime, timedelta
import sys
import time

import feed
import sources
from core import FIRST_DAY, KST, ROOT, WINDOW, add_reading, attempt, due, explain_gaps, kst, load, merge, publish, save, settled

RUN_HOURS = (0, 1, 2, 3, 5, 7, 9, 11, 13, 15, 17, 18, 19, 20, 21, 22, 23)   # must match the timer at cron-job.org
RUN_MINUTE = 56
OFFSETS = (-60, 0, 60, 120)     # a safety read, the mark itself, then two retries only if needed


def next_run(now):
    """When the timer fires again. A start up to two minutes early still counts as this run."""
    slot = datetime.fromtimestamp(now + 120, KST).replace(minute=RUN_MINUTE, second=0, microsecond=0)
    while slot.timestamp() <= now + 120 or slot.hour not in RUN_HOURS:
        slot += timedelta(hours=1)
    return slot.timestamp()


def discover(posts, status):
    for name, listing in (("youtube_posts", lambda: sources.youtube_posts({p["id"]: p for p in posts})),
                          ("tiktok_posts", sources.tiktok_posts),
                          ("instagram_posts", sources.instagram_posts)):
        found = attempt(status, name, listing, lambda rows: f"{len(rows)} listed")
        for item in found or []:
            cover = item.pop("cover", None)
            if cover and item["at"][:10] >= FIRST_DAY:
                folder, suffix = ("instagram", ".jpg") if item["kind"] == "instagram" else ("tiktok", ".webp")
                sources.save_cover(cover, ROOT / "site" / folder / (item["id"][3:] + suffix))
        merge(posts, found or [], time.time())


def read(posts, status):
    for name, prefix, reader in (("youtube_counts", "yt:", sources.youtube_counts),
                                 ("tiktok_counts", "tt:", sources.tiktok_counts),
                                 ("instagram_counts", "ig:", sources.instagram_counts)):
        batch = [p for p in posts if p["id"].startswith(prefix)]
        if not batch:
            continue
        counts = attempt(status, name, lambda: reader(batch), lambda r: f"{len(r)}/{len(batch)} read") or {}
        for post in batch:
            post["tries"] = post.get("tries", 0) + 1
            add_reading(post, time.time(), counts.get(post["id"], {}), post["url"])


def read_group(group, status):
    """Posts whose marks are close together share one series of reads."""
    moments = sorted({due(p) + o for p in group for o in OFFSETS})
    now = time.time()
    if any(due(p) < now for p in group):
        moments = [now] + [m for m in moments if m > now]       # joined late: read at once
    for moment in moments:
        if all(map(settled, group)):
            return
        time.sleep(max(0, moment - time.time()))
        batch = [p for p in group if not settled(p) and abs(due(p) - time.time()) <= WINDOW
                 and time.time() >= due(p) + OFFSETS[0] - 1]
        if batch:
            read(batch, status)


def store(posts, status):
    explain_gaps(posts, time.time())
    status["updated"] = kst(time.time())
    save("data/posts.json", posts)
    save("data/status.json", status)
    feed.build()
    publish("Three-hour readings")


def check():
    """Read the newest posts now, only to see that the numbers arrive. Nothing is recorded."""
    posts = load("data/posts.json", [])
    for reader, prefix in ((sources.youtube_counts, "yt:"), (sources.tiktok_counts, "tt:"),
                           (sources.instagram_counts, "ig:")):
        print(attempt({}, "check " + prefix, lambda: reader([p for p in posts if p["id"].startswith(prefix)][-4:])))


def main():
    posts, status = load("data/posts.json", []), load("data/status.json", {})
    end = next_run(time.time()) + 60        # the next run needs a moment to get ready
    while True:
        discover(posts, status)
        store(posts, status)
        now = time.time()
        queue = sorted((p for p in posts if not settled(p)
                        and now < due(p) + WINDOW and due(p) < end), key=due)
        if not queue:
            return
        wait = due(queue[0]) + OFFSETS[0] - now
        if wait > 3900:
            time.sleep(3600)            # look for new posts once more on the way
            continue
        read_group([p for p in queue if due(p) - due(queue[0]) <= WINDOW], status)


if __name__ == "__main__":
    check() if "--test" in sys.argv else main()
