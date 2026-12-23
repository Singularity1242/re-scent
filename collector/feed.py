"""Turn the archive into the files the web page reads."""
from core import CONTENT, best, kst, load, on_time, save


def point(post, metric):
    reading = best(post, metric)
    reviewed = reading["t"] if reading else post["found"]
    row = {"id": post["id"], "at": post["at"], "label": post.get("label") or post["title"],
           "value": reading[metric] if reading else None,
           "source": reading["src"] if reading else post["url"], "reviewed": reviewed,
           "item": {"kind": post["kind"], "url": post["url"], "title": post["title"], "at": post["at"],
                    "timeBasis": post["basis"], "method": "listing", "source": post["url"],
                    "reviewed": post["found"], **({"endedAt": post["ended"]} if post.get("ended") else {})}}
    if reading:
        row["observed"] = reading["t"]
        row["approximate"] = not on_time(post, reading)
    elif post.get("missed"):
        row["missed"] = post["missed"]
    return row


def build():
    posts = load("data/posts.json", [])
    search = load("data/search.json", {"google": [], "naver": []})
    status = load("data/status.json", {})
    by = {k: [p for p in posts if p["kind"] == k] for k in CONTENT}
    views = {k: [point(p, "views") for p in by[k]] for k in CONTENT}
    likes = {k: [point(p, "likes") for p in by[k]] for k in CONTENT}
    tracks = {k: views[k] for k in CONTENT if k != "instagram"}
    # The interface keeps Instagram likes in the main track and views beside it.
    tracks["instagram"] = likes["instagram"]
    tracks.update(google=[], naver=[])
    for kind in ("google", "naver"):
        for run in search[kind]:
            meta = {k: run[k] for k in ("kind", "region", "terms", "first", "last", "source", "reviewed")}
            tracks[kind] += [{"id": f"{kind}:{day}", "at": day, "label": day, "value": value,
                              "source": run["source"], "reviewed": run["reviewed"], "run": meta}
                             for day, value in run["days"]]
    changed = save("site/data/feed.json", {
        "updated": status.get("updated") or kst(0), "tracks": tracks, "igViews": views["instagram"],
        "ttLikes": likes["tiktok"], "ytLikes": {k: likes[k] for k in ("video", "shorts", "live")}})
    audience = load("data/audience.json", {})
    return save("site/data/audience.json", {
        k: [{x: r[x] for x in ("date", "count", "observed", "basis") if x in r} for r in rows]
        for k, rows in audience.items()}) or changed


if __name__ == "__main__":
    build()
