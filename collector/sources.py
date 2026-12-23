"""Public figures from the official accounts. Every function checks whose data it got."""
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
def tiktok_page(url, scope):
    """The data block that every public TikTok page carries."""
    script = re.search(r'<script[^>]*id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>(.+?)</script>', get(url), re.S)
    data = json.loads(script[1])["__DEFAULT_SCOPE__"].get(scope) if script else None
    if not data:
        raise Unavailable("TikTok page without data")
    return data


def tiktok_listing(limit=30):
    result = subprocess.run([sys.executable, "-m", "yt_dlp", "--ignore-config", "--no-cache-dir", "--simulate", "--no-warnings",
                             "--socket-timeout", "12", "-J", "--flat-playlist", "--playlist-end", str(limit), TT_HOME],
                            capture_output=True, timeout=75)
    if result.returncode:
        raise Unavailable("TikTok: " + result.stderr.decode("utf-8", "replace").strip()[-200:])
    # Photo posts have no running time and are not videos.
    rows = [e for e in json.loads(result.stdout).get("entries") or []
            if re.fullmatch(r"\d{19}", str(e.get("id"))) and e.get("timestamp") and e.get("duration")
            and str(e.get("uploader_id") or TT_OWNER) == TT_OWNER]
    if not rows:
        raise Unavailable("TikTok returned no posts")
    return rows


def tiktok_posts():
    out = []
    for e in tiktok_listing():
        title = (e.get("title") or e.get("description") or "TikTok").strip().splitlines()[0]
        covers = [t["url"] for t in e.get("thumbnails") or [] if str(t.get("url", "")).startswith("https://")]
        out.append({"id": "tt:" + e["id"], "kind": "tiktok", "title": title[:120], "at": kst(e["timestamp"]),
                    "basis": "published", "url": f"{TT_HOME}/video/{e['id']}", **({"cover": covers[0]} if covers else {})})
    return out


def tiktok_counts(posts):
    """The video page has the full numbers. The listing, rounded to hundreds, is the backup."""
    out = {}
    for post in posts:
        try:
            item = tiktok_page(post["url"], "webapp.video-detail")["itemInfo"]["itemStruct"]
            if item["id"] == post["id"][3:] and str(item["author"]["id"]) == TT_OWNER:
                stats = item.get("statsV2") or item["stats"]
                out[post["id"]] = {"views": int(stats["playCount"]), "likes": int(stats["diggCount"])}
        except (Unavailable, OSError, KeyError, ValueError):
            pass
    if len(out) < len(posts):
        for e in tiktok_listing():
            out.setdefault("tt:" + e["id"], {"views": e.get("view_count"), "likes": e.get("like_count")})
    return {p["id"]: out[p["id"]] for p in posts if p["id"] in out}


# ---------------------------------------------------------------- Instagram
def graph(path, fields):
    token = os.environ.get("INSTAGRAM_TOKEN", "").strip()
    if not token:
        raise Unavailable("INSTAGRAM_TOKEN is not set")
    try:
        return json.loads(get(f"https://graph.facebook.com/{path}?{urlencode({'fields': fields})}",
                              {"Authorization": "Bearer " + token}))
    except HTTPError as error:
        # Only the code is logged. Meta's message can repeat the token.
        try:
            reason = json.loads(error.read())["error"]
            detail = f"code {reason.get('code')}/{reason.get('error_subcode')}"
        except (ValueError, KeyError, TypeError):
            detail = f"HTTP {error.code}"
        raise Unavailable("Instagram API " + detail) from None


def instagram_api(fields):
    """Meta's official way to read another professional account's public figures."""
    pages = graph("me/accounts", "instagram_business_account").get("data", [])
    own = next((p["instagram_business_account"]["id"] for p in pages if p.get("instagram_business_account")), None)
    if not own:
        raise Unavailable("Instagram: the token sees no linked account")
    found = graph(own, f"business_discovery.username(rescene_official){{username,{fields}}}")["business_discovery"]
    if found["username"] != "rescene_official":
        raise Unavailable("Instagram returned another account")
    return found


def instagram_media(fields):
    rows = instagram_api(f"media.limit(30){{permalink,{fields}}}").get("media", {}).get("data", [])
    if not rows:
        raise Unavailable("Instagram returned no posts")
    return {"ig:" + re.search(r"/(?:p|reel|tv)/([\w-]+)", r["permalink"])[1]: r for r in rows}


def instagram_posts():
    out = []
    for key, row in instagram_media("timestamp,media_type,media_url,thumbnail_url").items():
        at = kst(epoch(row["timestamp"]))
        kind = "Reel" if "/reel/" in row["permalink"] else "Post"
        cover = row.get("thumbnail_url") or (row.get("media_url") if row.get("media_type") != "VIDEO" else None)
        out.append({"id": key, "kind": "instagram", "title": f"RESCENE Instagram {kind} · {at[5:7]}/{at[8:10]} {at[11:16]} KST",
                    "at": at, "basis": "published", "url": row["permalink"], **({"cover": cover} if cover else {})})
    return out


def instagram_counts(posts):
    rows = instagram_media("like_count")
    return {p["id"]: {"likes": rows[p["id"]].get("like_count")} for p in posts if p["id"] in rows}


def save_cover(url, file):
    """A cover is decoration. A failed download is not a problem."""
    if file.exists():
        return
    try:
        with urlopen(Request(url, headers={"User-Agent": AGENT}), timeout=15) as response:
            body = response.read(3_000_000)
            if response.headers.get_content_type().startswith("image/"):
                file.write_bytes(body)
    except OSError:
        pass


# ---------------------------------------------------------------- Daily followers
def youtube_followers():
    row = youtube_api("channels", part="statistics", id=YT_CHANNEL)["items"][0]
    # YouTube itself only publishes three significant digits.
    return int(row["statistics"]["subscriberCount"]), None


def tiktok_followers():
    info = tiktok_page(TT_HOME, "webapp.user-detail")["userInfo"]
    if str(info["user"]["id"]) != TT_OWNER:
        raise Unavailable("TikTok returned another account")
    return int(info["statsV2"]["followerCount"]), "statsV2"


def spotify_listeners():
    # Browsers get an empty app shell. A plain client gets the finished page with the number in it.
    shown = re.search(r'monthly-listeners-label">([\d,]+) monthly listeners', get(SPOTIFY, {"User-Agent": "rescene-data/1.0"}))
    if not shown:
        raise Unavailable("Spotify page without a full number")
    return int(shown[1].replace(",", "")), None


def instagram_followers():
    return int(instagram_api("followers_count")["followers_count"]), None


FOLLOWERS = {"youtube": youtube_followers, "tiktok": tiktok_followers,
             "spotify": spotify_listeners, "instagram": instagram_followers}


# ---------------------------------------------------------------- Search indices
def month_run(kind, source, last, days):
    first = last[:8] + "01"
    expected = [(date.fromisoformat(first) + timedelta(i)).isoformat()
                for i in range((date.fromisoformat(last) - date.fromisoformat(first)).days + 1)]
    if [d for d, _ in days] != expected or not all(0 <= v <= 100 for _, v in days):
        raise Unavailable(f"{kind}: {last} is not out yet, newest finished day {days[-1][0] if days else None}")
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
    """The official search trend API (NAVER API HUB). Without a key this stays blank."""
    client, secret = (os.environ.get(k, "").strip() for k in ("NAVER_CLIENT_ID", "NAVER_CLIENT_SECRET"))
    if not client or not secret:
        raise Unavailable("Naver key is not set")
    body = {"startDate": last[:8] + "01", "endDate": last, "timeUnit": "date",
            "keywordGroups": [{"groupName": "RESCENE", "keywords": TERMS}]}
    try:
        reply = get("https://naverapihub.apigw.ntruss.com/search-trend/v1/search",
                    {"X-NCP-APIGW-API-KEY-ID": client, "X-NCP-APIGW-API-KEY": secret, "Content-Type": "application/json"},
                    json.dumps(body).encode())
    except HTTPError as error:
        raise Unavailable(f"Naver DataLab: HTTP {error.code}") from None
    days = [(r["period"], round(r["ratio"])) for r in json.loads(reply)["results"][0]["data"]]
    return month_run("naver", "https://datalab.naver.com/keyword/trendSearch.naver", last, days)


SEARCH = {"google": google_trends, "naver": naver_datalab}
