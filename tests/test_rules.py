import sys, time, unittest
from pathlib import Path
from unittest import mock
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "collector"))
import collect, core, daily, feed, sources
from core import epoch, kst

AT = "2026-12-25T18:00:07+09:00"
def post(**k): return {"id": "yt:abcdefghijk", "kind": "shorts", "title": "t", "at": AT, "basis": "published",
                       "url": "https://www.youtube.com/watch?v=abcdefghijk", "found": AT, "readings": [], **k}

class Clock:
    def __init__(self, now): self.now = now
    def time(self): return self.now
    def sleep(self, s): self.now += max(0, s)

class Rules(unittest.TestCase):
    def test_window_edges(self):
        p = post(); d = core.due(p)
        self.assertFalse(core.add_reading(p, d - 301, {"views": 1}, "s"))
        self.assertFalse(core.add_reading(p, d + 301, {"views": 1}, "s"))
        self.assertTrue(core.add_reading(p, d - 300, {"views": 1, "likes": 0}, "s"))
        self.assertTrue(core.add_reading(p, d + 2, {"views": 9, "likes": 3}, "s"))
        self.assertEqual(core.best(p, "views")["views"], 9)
        self.assertEqual(core.best(p, "likes")["likes"], 3)
    def test_metrics_are_independent(self):
        p = post(); d = core.due(p)
        core.add_reading(p, d - 60, {"views": 5, "likes": 2}, "s"); core.add_reading(p, d, {"views": 6}, "s")
        self.assertEqual((core.best(p, "views")["views"], core.best(p, "likes")["likes"]), (6, 2))
        self.assertFalse(core.settled(p))
    def test_real_reading_beats_estimate(self):
        p = post(); d = core.due(p); p["readings"] = [{"t": kst(d), "views": 5, "src": "s", "estimate": True}]
        self.assertFalse(core.on_time(p, core.best(p, "views")))
        core.add_reading(p, d + 90, {"views": 7}, "s"); self.assertEqual(core.best(p, "views")["views"], 7)
    def test_gap_reasons_and_no_fill(self):
        late = post(found="2026-12-25T22:00:00+09:00"); tried = post(tries=4); off = post()
        core.explain_gaps([late, tried, off], epoch(AT) + 20000)
        self.assertEqual([x["missed"] for x in (late, tried, off)], ["found_late", "source_failed", "not_running"])
        self.assertIsNone(feed.point(late, "views")["value"])
    def test_merge_keeps_readings(self):
        p = post(readings=[{"t": AT, "views": 1, "src": "s"}]); rows = [p]
        core.merge(rows, [{k: p[k] for k in ("id", "kind", "title", "basis", "url")} | {"at": "2026-12-25T19:00:00+09:00"}], epoch(AT))
        self.assertEqual((len(rows), rows[0]["at"]), (1, AT))
    def test_closing_day(self):
        f = lambda s: daily.closing_day(epoch(s))
        self.assertEqual(f("2026-12-31T23:20:00+09:00"), "2026-12-31")
        self.assertEqual(f("2027-01-01T00:40:00+09:00"), "2026-12-31")
        self.assertIsNone(f("2027-01-01T03:34:00+09:00"))
    def test_followers_once_a_day_and_plausible(self):
        rows = {"youtube": [{"date": "2026-12-23", "count": 1510000}]}
        with mock.patch.object(daily, "PLATFORMS", ("youtube",)), mock.patch.object(daily.time, "sleep"), \
             mock.patch.object(core, "print", lambda *a, **k: None, create=True):
            for value in (12, 1520000, 1530000):
                with mock.patch.dict(sources.FOLLOWERS, youtube=lambda: (value, None)):
                    daily.followers(rows, {}, "2026-12-24")
        self.assertEqual([r["count"] for r in rows["youtube"]], [1510000, 1520000])
    def test_duration(self):
        self.assertEqual([sources.seconds(x) for x in ("PT1M2S", "P0D", "PT1H", None)], [62, 0, 3600, 0])

class Run(unittest.TestCase):
    """A whole run against a fake clock and fake platforms."""
    def simulate(self, start, posts, fail=lambda t: False):
        clock, reads, saved = Clock(start), [], {}
        def yt(ps):
            reads.append(clock.now); clock.now += 1
            if fail(clock.now): raise sources.Unavailable("down")
            return {p["id"]: {"views": int(clock.now - epoch(p["at"])), "likes": 1} for p in ps}
        def tt(ps):
            clock.now += 8
            return {p["id"]: {"views": 5, "likes": 1} for p in ps}
        with mock.patch.object(collect, "time", clock), mock.patch.object(collect, "load", lambda f, d: posts if "posts" in f else {}), \
             mock.patch.object(collect, "save", lambda f, v: saved.update({f: v})), mock.patch.object(collect, "publish", lambda m: None), \
             mock.patch.object(collect.feed, "build", lambda: None), mock.patch.object(collect, "discover", lambda p, s: None), \
             mock.patch.object(core, "print", lambda *a, **k: None, create=True), \
             mock.patch.object(sources, "youtube_counts", yt), mock.patch.object(sources, "tiktok_counts", tt):
            collect.main()
        return clock, reads
    def timed(self, start, stop, posts, fail=lambda t: False):
        """Runs as the outside timer starts them, one after another."""
        clock = Clock(start)
        while clock.now < stop:
            began = clock.now
            clock, reads = self.simulate(began + 15, posts, fail)
            clock.now = max(clock.now, collect.next_run(began))
            if len(reads) and all(map(core.settled, posts)): break
        return clock
    def test_hits_the_mark(self):
        p = post(); d = core.due(p)
        clock, reads = self.simulate(d - 230, [p])
        self.assertLessEqual(abs(epoch(core.best(p, "views")["t"]) - d), 2)
        self.assertTrue(core.settled(p)); self.assertLess(clock.now, d + 70); self.assertEqual(len(reads), 2)
    def test_nothing_due_exits_at_once(self):
        p = post(); start = core.due(p) - 7500
        self.assertEqual(self.simulate(start, [p])[0].now, start)
    def test_schedule(self):
        for start, hour in (("00:56:11", "01:56"), ("03:56:11", "05:56"), ("00:55:30", "01:56"), ("23:56:20", "00:56")):
            self.assertEqual(kst(collect.next_run(epoch(f"2026-12-25T{start}+09:00")))[11:16], hour)
    def test_every_minute_of_the_day_is_read(self):
        for minute in range(0, 1440, 7):
            p = post(at=kst(epoch("2026-12-25T00:00:07+09:00") + minute * 60)); d = core.due(p)
            self.timed(collect.next_run(d - 9000), d + 60, [p])
            self.assertLessEqual(abs(epoch(core.best(p, "views")["t"]) - d), 20, p["at"])
    def test_long_wait(self):
        p = post(at="2026-12-25T18:50:07+09:00"); d = core.due(p)
        self.simulate(d - 3200, [p]); self.assertLessEqual(abs(epoch(core.best(p, "views")["t"]) - d), 2)
    def test_retries_after_failure(self):
        p = post(); d = core.due(p)
        self.simulate(d - 230, [p], lambda t: t < d + 100)
        self.assertAlmostEqual(epoch(core.best(p, "views")["t"]) - d, 121, delta=2)
    def test_total_failure_is_blank(self):
        p = post(); d = core.due(p)
        clock, _ = self.simulate(d - 230, [p], lambda t: True)
        self.assertEqual(p["readings"], []); core.explain_gaps([p], d + 400); self.assertEqual(p["missed"], "source_failed")
    def test_joins_late(self):
        p = post(); d = core.due(p)
        self.simulate(d + 90, [p]); self.assertAlmostEqual(epoch(core.best(p, "views")["t"]) - d, 91, delta=2)
    def test_three_posts_and_two_platforms(self):
        a, b = post(), post(id="yt:bbbbbbbbbbb", at="2026-12-25T18:30:10+09:00")
        c = post(id="tt:7722344029202943239", kind="tiktok", at="2026-12-25T18:00:00+09:00", url="x")
        self.simulate(core.due(a) - 230, [a, b, c])
        for p in (a, b, c):
            self.assertLessEqual(abs(epoch(core.best(p, "views")["t"]) - core.due(p)), 30, p["id"])

if __name__ == "__main__": unittest.main()
