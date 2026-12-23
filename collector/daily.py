"""Once a day: the four follower counts at 23:50 KST, then the search indices."""
from datetime import date, datetime, timedelta
import sys
import time

import feed
import sources
from collect import note
from core import KST, PLATFORMS, kst, load, publish, save


def closing_day(now):
    """The day a reading belongs to. Outside 23:00-03:00 KST there is no closing reading."""
    local = datetime.fromtimestamp(now, KST)
    if local.hour == 23:
        return local.date().isoformat()
    if local.hour < 3:
        return (local.date() - timedelta(1)).isoformat()
    return None


def followers(audience, status, day):
    for name in PLATFORMS:
        rows = audience.setdefault(name, [])
        if any(r["date"] == day for r in rows):
            continue
        for attempt in range(3):
            try:
                count, basis = sources.FOLLOWERS[name]()
                previous = rows[-1]["count"] if rows else count
                if not previous * .5 < count < previous * 2:
                    raise sources.Unavailable(f"implausible value {count}")
                rows.append({"date": day, "count": count, "observed": kst(time.time()), **({"basis": basis} if basis else {})})
                rows.sort(key=lambda r: r["date"])
                note(status, name + "_followers", True, str(count))
                break
            except Exception as error:
                note(status, name + "_followers", False, f"{type(error).__name__}: {error}"[:200])
                time.sleep(20 if attempt < 2 else 0)


def search(archive, status, today):
    yesterday = (date.fromisoformat(today) - timedelta(1)).isoformat()
    for name, reader in sources.SEARCH.items():
        runs = archive.setdefault(name, [])
        if any(r["last"] >= yesterday for r in runs):
            continue
        # Prefer the newest complete day. The platforms can publish a day or two late.
        for back in range(3):
            last = (date.fromisoformat(yesterday) - timedelta(back)).isoformat()
            if any(r["last"] >= last for r in runs):
                break
            try:
                run = reader(last)
            except Exception as error:
                note(status, name + "_search", False, f"{type(error).__name__}: {error}"[:200])
                if "incomplete" in str(error):
                    continue
                break
            archive[name] = sorted([r for r in runs if r["first"] != run["first"]] + [run], key=lambda r: r["first"])
            note(status, name + "_search", True, "through " + last)
            break


def main(test=False):
    now = time.time()
    audience, status = load("data/audience.json", {}), load("data/daily-status.json", {})
    archive = load("data/search.json", {"google": [], "naver": []})
    if test:                                      # check every source without recording a day
        for name in PLATFORMS:
            try:
                note(status, name + "_followers", True, "test " + str(sources.FOLLOWERS[name]()[0]))
            except Exception as error:
                note(status, name + "_followers", False, f"test {type(error).__name__}: {error}"[:200])
    else:
        day = closing_day(now)
        if day:
            mark = datetime.fromisoformat(day + "T23:50:00+09:00").timestamp()
            if mark > now:
                time.sleep(mark - now)
            followers(audience, status, day)
            save("data/audience.json", audience)
    search(archive, status, kst(time.time())[:10])
    save("data/search.json", archive)
    save("data/daily-status.json", status)
    feed.build()
    publish("Record daily figures")


if __name__ == "__main__":
    main("--test" in sys.argv)
