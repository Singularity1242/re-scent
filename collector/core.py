"""Shared rules. Times are stored as KST ISO strings with seconds."""
from datetime import datetime, timedelta, timezone
import json
import os
from pathlib import Path
import subprocess
import time

ROOT = Path(__file__).resolve().parent.parent
KST = timezone(timedelta(hours=9))
THREE_HOURS = 10800
WINDOW = 300          # a reading counts as on time within five minutes of the mark
FIRST_DAY = "2026-12-01"
CONTENT = ("video", "shorts", "live", "instagram", "tiktok")
AUTOMATIC = ("video", "shorts", "live", "tiktok")
PLATFORMS = ("youtube", "spotify", "instagram", "tiktok")


def kst(seconds):
    return datetime.fromtimestamp(int(seconds), KST).isoformat(timespec="seconds")


def epoch(text):
    return datetime.fromisoformat(text.replace("Z", "+00:00")).timestamp()


def load(path, default):
    file = ROOT / path
    return json.loads(file.read_text("utf-8")) if file.exists() else default


def save(path, value):
    file = ROOT / path
    file.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(value, ensure_ascii=False, indent=1) + "\n"
    if file.exists() and file.read_text("utf-8") == text:
        return False
    temp = file.with_suffix(".tmp")
    temp.write_text(text, "utf-8")
    temp.replace(file)
    return True


def publish(message):
    """Commit and push. Without GitHub Actions the files are only written locally."""
    if not os.environ.get("GITHUB_ACTIONS"):
        return
    def git(*args, check=True):
        return subprocess.run(["git", *args], cwd=ROOT, check=check, capture_output=True, text=True)
    git("add", "data", "site/data", "site/tiktok")
    if git("diff", "--cached", "--quiet", check=False).returncode == 0:
        return
    git("commit", "-m", message)
    for attempt in range(5):
        if git("push", check=False).returncode == 0:
            return
        time.sleep(2 + attempt * 3)
        git("pull", "--rebase", check=False)
    raise RuntimeError("push failed")


def attempt(status, name, action, describe=str):
    """Run one source and note the outcome. One platform never stops another."""
    row = status.setdefault("sources", {}).setdefault(name, {})
    row["checked"] = kst(time.time())
    try:
        value = action()
        row.update(ok=True, detail=describe(value)[:200], last_ok=row["checked"])
    except Exception as error:
        value = None
        row.update(ok=False, detail=f"{type(error).__name__}: {error}"[:200])
    print(row["checked"], name, "ok" if row["ok"] else "FAILED", row["detail"], flush=True)
    return value


def due(post):
    return epoch(post["at"]) + THREE_HOURS


def needed(post):
    return ("likes",) if post["kind"] == "instagram" else ("views", "likes")


def best(post, metric):
    """The reading closest to the three-hour mark. An earlier one wins a tie."""
    rows = [r for r in post.get("readings", []) if isinstance(r.get(metric), int)]
    return min(rows, key=lambda r: (bool(r.get("estimate")), abs(epoch(r["t"]) - due(post)), epoch(r["t"])), default=None)


def on_time(post, reading):
    return reading is not None and not reading.get("estimate") and abs(epoch(reading["t"]) - due(post)) <= WINDOW


def settled(post):
    """Nothing later can be closer: every metric was read at or after the mark."""
    target = due(post)
    return all(any(isinstance(r.get(m), int) and 0 <= epoch(r["t"]) - target <= WINDOW
                   for r in post.get("readings", [])) for m in needed(post))


def add_reading(post, when, counts, source):
    """Keep a reading only if it was really taken inside the window."""
    if abs(when - due(post)) > WINDOW:
        return False
    clean = {m: counts[m] for m in ("views", "likes")
             if type(counts.get(m)) is int and counts[m] >= 0}
    if not clean:
        return False
    post.setdefault("readings", []).append({"t": kst(when), **clean, "src": source})
    post.pop("missed", None)
    return True


def explain_gaps(posts, now):
    """Say why a finished window is empty. Never fill it."""
    for post in posts:
        if now <= due(post) + WINDOW or post.get("missed") or \
                all(best(post, m) for m in needed(post)):
            continue
        if post["kind"] not in AUTOMATIC:
            post["missed"] = "unsupported"
        elif epoch(post["found"]) > due(post) + WINDOW:
            post["missed"] = "found_late"
        else:
            post["missed"] = "source_failed" if post.get("tries") else "not_running"


def merge(posts, found, now):
    """Add new posts by ID. A known post keeps its readings."""
    known = {p["id"]: p for p in posts}
    for item in found:
        old = known.get(item["id"])
        if old is None:
            if item["at"][:10] < FIRST_DAY:
                continue
            row = {**item, "found": kst(now), "readings": []}
            posts.append(row)
            known[row["id"]] = row
        elif not old["readings"] and now < epoch(item["at"]) + THREE_HOURS - WINDOW:
            # A premiere or stream can get its real start time after it is first seen.
            for key in ("at", "basis", "kind"):
                old[key] = item[key]
        if old is not None and item.get("ended"):
            old["ended"] = item["ended"]
    posts.sort(key=lambda p: (epoch(p["at"]), p["id"]))
