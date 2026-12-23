"""One-time import of the figures collected by the previous site (v110)."""
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "collector"))
from core import AUTOMATIC, kst, epoch, save
import feed

source = Path(sys.argv[1])
pulse = json.loads((source / "pulse.json").read_text("utf-8"))
old_audience = json.loads((source / "audience.json").read_text("utf-8"))
posts = {}


def take(rows, metric):
    for p in rows:
        item = p["item"]
        post = posts.setdefault(p["id"], {
            "id": p["id"], "kind": item["kind"], "title": item["title"], "label": p["label"], "at": p["at"],
            "basis": item["timeBasis"], "url": item["url"], "found": item["reviewed"], "readings": [],
            **({"ended": item["endedAt"]} if item.get("endedAt") else {})})
        if p["value"] is None:
            continue
        when = kst(epoch(p["observed"]))
        row = next((r for r in post["readings"] if r["t"] == when and r["src"] == p["source"]), None)
        if row is None:
            row = {"t": when, "src": p["source"]}
            post["readings"].append(row)
        row[metric] = p["value"]


for kind in ("video", "shorts", "live"):
    take(pulse["tracks"][kind], "views")
    take(pulse["ytLikes"][kind], "likes")
take(pulse["tracks"]["tiktok"], "views")
take(pulse["ttLikes"], "likes")
take(pulse["igViews"], "views")
take(pulse["tracks"]["instagram"], "likes")
rows = sorted(posts.values(), key=lambda p: (epoch(p["at"]), p["id"]))
for p in rows:
    if not p["readings"]:
        p["missed"] = "archive"
save("data/posts.json", rows)
search = {}
for kind in ("google", "naver"):
    points = pulse["tracks"][kind]
    search[kind] = [{**points[-1]["run"], "days": [[p["at"], p["value"]] for p in points]}]
save("data/search.json", search)
# The last day was read at 03:34, long before it ended. It is not a daily close.
save("data/audience.json", {k: [r for r in v if r["date"] < "2026-12-24"] for k, v in old_audience.items()})
save("data/status.json", {"updated": pulse["updated"]})
feed.build()
print(len(rows), "posts", {k: len(v[0]["days"]) for k, v in search.items()})
