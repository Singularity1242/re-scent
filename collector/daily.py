"""Once a day: the four follower counts at 23:50 KST, and yesterday's search index."""
from datetime import date, datetime, timedelta
import os
import sys
import time

import feed
import sources
from core import KST, PLATFORMS, attempt, kst, load, publish, save


def closing_day(now):
    """The day a reading belongs to. Outside 23:00-03:00 KST there is no closing reading."""
    local = datetime.fromtimestamp(now, KST)
    if 3 <= local.hour < 23:
        return None
    return (local.date() - timedelta(local.hour < 3)).isoformat()


def followers(audience, status, day):
    for name in PLATFORMS:
        rows = audience.setdefault(name, [])
        for pause in (0, 20, 40):
            if any(r["date"] == day for r in rows):
                break
            time.sleep(pause)
            result = attempt(status, name + "_followers", sources.FOLLOWERS[name])
            # A sudden halving or doubling is a misread page, not news.
            if result and (not rows or rows[-1]["count"] / 2 < result[0] < rows[-1]["count"] * 2):
                rows.append({"date": day, "count": result[0], "observed": kst(time.time()),
                             **({"basis": result[1]} if result[1] else {})})


def search(archive, status, today):
    """One query per month and platform. Its newest finished day can be a day or two old."""
    for name, reader in sources.SEARCH.items():
        if name == "naver" and not os.environ.get("NAVER_CLIENT_ID"):
            continue            # hidden on the site until there is a key
        for back in (1, 2, 3):
            last = (date.fromisoformat(today) - timedelta(back)).isoformat()
            runs = archive.setdefault(name, [])
            if any(r["last"] >= last for r in runs):
                break
            run = attempt(status, name + "_search", lambda: reader(last), lambda r: "through " + r["last"])
            if run:
                archive[name] = sorted([r for r in runs if r["first"] != run["first"]] + [run], key=lambda r: r["first"])
                break


def main(test=False):
    audience, status = load("data/audience.json", {}), load("data/daily-status.json", {})
    archive = load("data/search.json", {})
    day = closing_day(time.time())
    if test:                                      # check every source without recording a day
        for name in PLATFORMS:
            attempt(status, name + "_followers", sources.FOLLOWERS[name], lambda r: f"test {r[0]}")
    elif day:
        time.sleep(max(0, datetime.fromisoformat(day + "T23:50:00+09:00").timestamp() - time.time()))
        followers(audience, status, day)
    search(archive, status, kst(time.time())[:10])
    save("data/audience.json", audience)
    save("data/search.json", archive)
    save("data/daily-status.json", status)
    feed.build()
    publish("Daily figures")


if __name__ == "__main__":
    main("--test" in sys.argv)
