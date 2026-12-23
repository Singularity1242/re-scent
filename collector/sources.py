"""Public figures from the official accounts. Every function checks whose data it got."""
import base64
from datetime import date, timedelta
import json
import os
import re
import subprocess
import sys
import time
from urllib.error import HTTPError
from urllib.parse import quote, urlencode
from urllib.request import HTTPCookieProcessor, Request, build_opener, urlopen

from core import epoch, kst

YT_CHANNEL = "UCtKtCiaWRz-d3EZn2xd1mdA"
TT_OWNER = "7322095026471879687"
TT_HOME = "https://www.tiktok.com/@rescene_official"
IG_HOME = "https://www.instagram.com/rescene_official/"
IG_OWNER = "64343094562"
SPOTIFY = "https://open.spotify.com/artist/5deOsjuFTKrNMJW3rKuL8S"
AGENT = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
         "(KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36")
TERMS = ["리센느", "RESCENE"]


class Unavailable(Exception):
    """The source answered without the figure we need."""


def get(url, headers=None, data=None, opener=None, timeout=20):
    request = Request(url, data=data, headers={"User-Agent": AGENT, "Accept-Language": "en-US,en;q=0.9", **(headers or {})})
    with (opener.open if opener else urlopen)(request, timeout=timeout) as response:
        return response.read(12_000_000).decode("utf-8", "replace")


# ---------------------------------------------------------------- YouTube
def youtube_api(path, **params):
    key = os.environ.get("YOUTUBE_API_KEY", "").strip()
    if not key:
        raise Unavailable("YOUTUBE_API_KEY is not set")
    try:
        # The key travels in a header so it can never end up in a logged address.
        return json.loads(get(f"https://www.googleapis.com/youtube/v3/{path}?{urlencode(params)}",
                              {"X-goog-api-key": key}))
    except HTTPError as error:
        raise Unavailable(f"YouTube API {path}: HTTP {error.code}") from None


def playlist(prefix):
    rows = youtube_api("playlistItems", part="contentDetails", maxResults=50, playlistId=prefix + YT_CHANNEL[2:])
    return [r["contentDetails"]["videoId"] for r in rows.get("items", [])]


def is_short_page(code):
    """youtube.com/shorts/ID stays put for a Short and redirects for any other video."""
    try:
        with urlopen(Request("https://www.youtube.com/shorts/" + code, method="HEAD",
                             headers={"User-Agent": AGENT}), timeout=12) as response:
            if "/shorts/" in response.url:
                return True
            return False if "/watch" in response.url else None
    except OSError:
        return None


def seconds(duration):
    m = re.fullmatch(r"P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?", duration or "")
    return sum(int(v or 0) * f for v, f in zip(m.groups(), (86400, 3600, 60, 1))) if m else 0


def youtube_posts(known):
    ids, section = dict.fromkeys(playlist("UU")), {}
    # Channel tabs are also published as playlists. They tell Shorts and streams apart.
    for prefix, kind in (("UULF", "video"), ("UUSH", "shorts"), ("UULV", "live")):
        try:
            for code in playlist(prefix):
                ids[code] = None
                section[code] = kind
        except Unavailable:
            continue
    out = []
    codes = list(ids)
    for start in range(0, len(codes), 50):
        rows = youtube_api("videos", part="snippet,contentDetails,liveStreamingDetails", maxResults=50,
                           id=",".join(codes[start:start + 50]))
        for row in rows.get("items", []):
            snippet, live = row["snippet"], row.get("liveStreamingDetails")
            code = row["id"]
            if snippet["channelId"] != YT_CHANNEL or snippet.get("liveBroadcastContent") == "upcoming":
                continue
            if live and not live.get("actualStartTime"):
                continue
            length = seconds(row.get("contentDetails", {}).get("duration"))
            kind = section.get(code)
            if live and kind is None and length == 0:
                kind = "live"          # on air now, not listed under a tab yet
            if kind is None and "yt:" + code in known:
                kind = known["yt:" + code]["kind"]
            if kind is None:
                kind = "shorts" if length <= 180 and is_short_page(code) else "video"
            item = {"id": "yt:" + code, "kind": kind, "title": snippet["title"][:200],
                    "at": kst(epoch(live["actualStartTime"] if live else snippet["publishedAt"])),
                    "basis": "actual" if kind == "live" else "published",
                    "url": "https://www.youtube.com/watch?v=" + code}
            if live and live.get("actualEndTime"):
                item["ended"] = kst(epoch(live["actualEndTime"]))
            out.append(item)
    if not out:
        raise Unavailable("YouTube returned no posts")
    return out


def youtube_counts(posts):
    out = {}
    codes = [p["id"][3:] for p in posts]
    for start in range(0, len(codes), 50):
        rows = youtube_api("videos", part="snippet,statistics", maxResults=50, id=",".join(codes[start:start + 50]))
        for row in rows.get("items", []):
            if row["snippet"]["channelId"] != YT_CHANNEL:
                continue
            stats = row.get("statistics", {})
            out["yt:" + row["id"]] = {m: int(stats[k]) for m, k in (("views", "viewCount"), ("likes", "likeCount")) if k in stats}
    return out


# ---------------------------------------------------------------- TikTok
def yt_dlp(*args, timeout=75):
    result = subprocess.run([sys.executable, "-m", "yt_dlp", "--ignore-config", "--no-cache-dir", "--simulate",
                             "--no-warnings", "--socket-timeout", "12", "--retries", "1", *args],
                            capture_output=True, timeout=timeout)
    if result.returncode:
        raise Unavailable("TikTok: " + result.stderr.decode("utf-8", "replace").strip()[-200:])
    return json.loads(result.stdout)


def tiktok_row(entry):
    code = str(entry.get("id") or "")
    owner = str(entry.get("uploader_id") or TT_OWNER)
    # Photo posts have no running time and are not videos.
    if not re.fullmatch(r"\d{19}", code) or owner != TT_OWNER or not entry.get("timestamp") or not entry.get("duration"):
        return None
    title = (entry.get("title") or entry.get("description") or "TikTok").strip().splitlines()
    counts = {m: entry[k] for m, k in (("views", "view_count"), ("likes", "like_count")) if type(entry.get(k)) is int}
    pictures = [t["url"] for t in entry.get("thumbnails") or [] if str(t.get("url", "")).startswith("https://")]
    return {"id": "tt:" + code, "kind": "tiktok", "title": (title[0] if title else "TikTok")[:120],
            "at": kst(entry["timestamp"]), "basis": "published", "url": f"{TT_HOME}/video/{code}"}, counts, pictures


def tiktok_listing(limit=30):
    listing = yt_dlp("-J", "--flat-playlist", "--playlist-end", str(limit), TT_HOME)
    rows = [r for r in map(tiktok_row, listing.get("entries") or []) if r]
    if not rows:
        raise Unavailable("TikTok returned no posts")
    return rows


def tiktok_counts(posts):
    wanted = {p["id"]: p for p in posts}
    out = {}
    try:
        out = {item["id"]: counts for item, counts, _ in tiktok_listing() if item["id"] in wanted and counts}
    except (Unavailable, subprocess.TimeoutExpired):
        pass
    for key, post in wanted.items():
        if len(out.get(key, {})) == 2:
            continue
        try:
            row = tiktok_row(yt_dlp("-J", "--no-playlist", post["url"], timeout=40))
            if row and row[0]["id"] == key:
                out[key] = {**row[1], **out.get(key, {})}
        except (Unavailable, subprocess.TimeoutExpired):
            continue
    return out


# ---------------------------------------------------------------- Daily followers
def youtube_followers():
    row = youtube_api("channels", part="statistics", id=YT_CHANNEL)["items"][0]
    # YouTube itself only publishes three significant digits.
    return int(row["statistics"]["subscriberCount"]), None


def tiktok_followers():
    html = get(TT_HOME)
    script = re.search(r'<script[^>]*id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>(.+?)</script>', html, re.S)
    if not script:
        raise Unavailable("TikTok profile without data")
    info = json.loads(script[1])["__DEFAULT_SCOPE__"].get("webapp.user-detail", {}).get("userInfo")
    if not info or str(info["user"]["id"]) != TT_OWNER:
        raise Unavailable("TikTok profile not returned")
    return int(info["statsV2"]["followerCount"]), "statsV2"


def spotify_listeners():
    html = get(SPOTIFY)
    texts = [html]
    for blob in re.findall(r'<script[^>]*type="text/plain"[^>]*>([A-Za-z0-9+/=\s]+)</script>', html):
        try:
            texts.append(base64.b64decode(blob).decode("utf-8", "replace"))
        except ValueError:
            continue
    for text in texts:
        found = {int(n) for n in re.findall(r'"monthlyListeners"\s*:\s*(\d{4,})', text)}
        if len(found) == 1:
            return found.pop(), None
    shown = re.search(r">\s*(\d{1,3}(?:,\d{3})+)\s+monthly listeners", html)
    if shown:
        return int(shown[1].replace(",", "")), None
    raise Unavailable("Spotify page without a full number")


def instagram_followers():
    problems = []
    for url, headers in ((IG_HOME, {}),
                         ("https://www.instagram.com/api/v1/users/web_profile_info/?username=rescene_official",
                          {"X-IG-App-ID": "936619743392459", "Referer": IG_HOME})):
        try:
            text = get(url, headers)
        except (HTTPError, OSError) as error:
            problems.append(type(error).__name__ + " " + str(getattr(error, "code", "")))
            continue
        if IG_OWNER not in text:
            problems.append("sign-in page")
            continue
        found = {int(n) for n in re.findall(r'"(?:follower_count|edge_followed_by)"\s*:\s*(?:\{"count"\s*:\s*)?(\d+)', text)}
        if len(found) == 1:
            return found.pop(), None
        problems.append("no full number")
    raise Unavailable("Instagram: " + ", ".join(problems))


FOLLOWERS = {"youtube": youtube_followers, "tiktok": tiktok_followers,
             "spotify": spotify_listeners, "instagram": instagram_followers}


# ---------------------------------------------------------------- Search indices
def month_run(kind, source, last, days):
    first = last[:8] + "01"
    expected = [(date.fromisoformat(first) + timedelta(i)).isoformat()
                for i in range((date.fromisoformat(last) - date.fromisoformat(first)).days + 1)]
    if [d for d, _ in days] != expected or not all(0 <= v <= 100 for _, v in days):
        raise Unavailable(f"{kind}: incomplete month")
    return {"kind": kind, "region": "KR", "terms": TERMS, "first": first, "last": last,
            "source": source, "reviewed": kst(time.time()), "days": [list(d) for d in days]}


def google_trends(last):
    """One query for the whole month, so every day shares the same scale."""
    span = f"{last[:8]}01 {last}"
    source = "https://trends.google.com/trends/explore?geo=KR&q=" + quote(" + ".join(TERMS)) + "&date=" + quote(span)
    opener = build_opener(HTTPCookieProcessor())
    base = "https://trends.google.com/trends/"
    try:
        get(base + "?geo=KR", opener=opener)
        request = {"comparisonItem": [{"keyword": " + ".join(TERMS), "geo": "KR", "time": span}], "category": 0, "property": ""}
        reply = get(base + "api/explore?" + urlencode({"hl": "en-US", "tz": "-540", "req": json.dumps(request)}), opener=opener)
        widget = next(w for w in json.loads(reply[reply.index("{"):])["widgets"] if w["id"] == "TIMESERIES")
        reply = get(base + "api/widgetdata/multiline?" + urlencode(
            {"hl": "en-US", "tz": "-540", "req": json.dumps(widget["request"]), "token": widget["token"]}), opener=opener)
        rows = json.loads(reply[reply.index("{"):])["default"]["timelineData"]
    except HTTPError as error:
        raise Unavailable(f"Google Trends: HTTP {error.code}") from None
    except (StopIteration, ValueError, KeyError) as error:
        raise Unavailable("Google Trends: " + type(error).__name__) from None
    # Trends stamps each day at 00:00 UTC. That stamp is the calendar date it shows.
    days = [(kst(int(r["time"]))[:10], r["value"][0]) for r in rows if not r.get("isPartial")]
    return month_run("google", source, last, days)


def naver_datalab(last):
    """The official API needs a free Naver developer ID. Without one this stays blank."""
    client, secret = (os.environ.get(k, "").strip() for k in ("NAVER_CLIENT_ID", "NAVER_CLIENT_SECRET"))
    if not client or not secret:
        raise Unavailable("Naver key is not set")
    body = {"startDate": last[:8] + "01", "endDate": last, "timeUnit": "date",
            "keywordGroups": [{"groupName": "RESCENE", "keywords": TERMS}]}
    try:
        reply = get("https://openapi.naver.com/v1/datalab/search",
                    {"X-Naver-Client-Id": client, "X-Naver-Client-Secret": secret, "Content-Type": "application/json"},
                    json.dumps(body).encode())
    except HTTPError as error:
        raise Unavailable(f"Naver DataLab: HTTP {error.code}") from None
    days = [(r["period"], round(r["ratio"])) for r in json.loads(reply)["results"][0]["data"]]
    return month_run("naver", "https://datalab.naver.com/keyword/trendSearch.naver", last, days)


SEARCH = {"google": google_trends, "naver": naver_datalab}
