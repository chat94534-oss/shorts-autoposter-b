"""Proves that a plan can never be uploaded twice. Uses a throwaway git remote and a fake uploader: no network.

Run: python -m unittest -v test_no_repeats
"""
import argparse
import datetime as dt
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest import mock

import ledger
import make_video

BANK = [{"id": f"plan-{i}", "title": f"Plan {i}", "format": "scenario", "lines": ["x"], "shots": [{}]}
        for i in range(1, 9)]
ET = make_video.TZ


def git(cwd, *args):
    subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@example.com", *args], cwd=cwd, check=True,
                   capture_output=True)


class Clock(dt.datetime):
    at = dt.datetime(2026, 12, 21, 14, 58, tzinfo=ET)

    @classmethod
    def now(cls, tz=None):
        return cls.at.astimezone(tz) if tz else cls.at.replace(tzinfo=None)


class NoRepeats(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.tmp, ignore_errors=True)
        self.remote = os.path.join(self.tmp, "remote.git")
        git(self.tmp, "init", "-q", "--bare", "-b", "main", self.remote)
        seed = self.checkout("seed")
        os.makedirs(os.path.join(seed, "logs"))
        self.save(seed, ledger.TOPICS, BANK)
        self.save(seed, ledger.STATE, {"used": [], "cycle_i": 0})
        with open(os.path.join(seed, ledger.HISTORY), "w") as f:
            f.write("date,topic_id,privacy\n")
        git(seed, "add", "-A")
        git(seed, "commit", "-qm", "seed")
        git(seed, "push", "-q", "origin", "HEAD:main")
        self.uploads = []
        Clock.at = dt.datetime(2026, 12, 21, 14, 58, tzinfo=ET)
        for p in (mock.patch.object(make_video.dt, "datetime", Clock), mock.patch.object(make_video, "log"),
                  mock.patch.object(make_video, "build", self.build), mock.patch.object(make_video, "upload", self.upload),
                  mock.patch.object(ledger.time, "sleep")):
            p.start()
            self.addCleanup(p.stop)

    def checkout(self, name):
        path = os.path.join(self.tmp, name)
        git(self.tmp, "clone", "-q", "--depth=1", "file://" + self.remote, path)
        return path

    @staticmethod
    def save(repo, path, data):
        with open(os.path.join(repo, path), "w") as f:
            json.dump(data, f)

    def build(self, plan, words=None):
        Clock.at += dt.timedelta(minutes=getattr(self, "render_minutes", 5))
        path = os.path.join(self.tmp, plan["id"] + ".mp4")
        open(path, "w").close()
        return path

    def upload(self, video, plan, publish_at=None, privacy="public"):
        self.uploads.append(plan["id"])
        self.publish_at = publish_at

    def run_job(self, repo, *args):
        """One posting job in its own checkout. Returns the exit code."""
        with mock.patch.multiple(ledger, HERE=repo), mock.patch.multiple(
                make_video, HERE=repo, LOGS_DIR=os.path.join(repo, "logs")), \
                mock.patch.object(sys, "argv", ["make_video.py", *(args or ["--fill-day"])]):
            try:
                make_video.main()
            except SystemExit as e:
                return e.code
        return 0

    def on_main(self):
        with mock.patch.object(ledger, "HERE", self.checkout(tempfile.mktemp(dir=self.tmp))):
            return ledger.load()

    def push_bank(self, topics):
        repo = self.checkout(tempfile.mktemp(dir=self.tmp))
        self.save(repo, ledger.TOPICS, topics)
        git(repo, "commit", "-qam", "bank")
        git(repo, "push", "-q", "origin", "HEAD:main")

    def assert_no_repeats(self):
        self.assertEqual(len(self.uploads), len(set(self.uploads)), self.uploads)

    def test_run_with_a_stale_checkout(self):
        """Dec 21: a second run waited 58 minutes, started on the old commit and posted the same 5 again."""
        first, stale = self.checkout("first"), self.checkout("stale")
        self.assertEqual(self.run_job(first), 0)
        self.assertEqual(self.run_job(stale), 0)
        self.assertEqual(len(self.uploads), 5)
        self.assert_no_repeats()

    def test_next_day_from_a_stale_checkout(self):
        first, stale = self.checkout("first"), self.checkout("stale")
        self.run_job(first)
        Clock.at = dt.datetime(2026, 12, 22, 0, 30, tzinfo=ET)
        self.run_job(stale)
        self.assertEqual(self.uploads, [t["id"] for t in BANK])
        self.assert_no_repeats()

    def test_two_runs_at_the_same_time(self):
        """Another run claims the same plan while this one renders it."""
        a, b = self.checkout("a"), self.checkout("b")
        real = self.build

        def build(plan, words=None):
            if not self.uploads:
                with mock.patch.object(make_video, "build", real):
                    self.run_job(b, "--count", "1")
            return real(plan)
        with mock.patch.object(make_video, "build", build):
            self.assertNotEqual(self.run_job(a), 0)
        self.assertEqual(self.uploads, ["plan-1"])

    def test_bank_edit_merged_during_a_render(self):
        real, new = self.build, {**BANK[0], "id": "plan-new", "title": "New"}

        def build(plan, words=None):
            if not self.uploads:
                self.push_bank(BANK + [new])
            return real(plan)
        with mock.patch.object(make_video, "build", build):
            self.assertEqual(self.run_job(self.checkout("a")), 0)
        self.assert_no_repeats()
        left = [t["id"] for t in self.on_main()["topics"]]
        self.assertIn("plan-new", left)
        self.assertFalse(set(left) & set(self.uploads))

    def test_refill_puts_posted_plans_back(self):
        self.run_job(self.checkout("a"))
        self.push_bank(BANK + [{**BANK[0], "id": "renamed"}])  # same title under a new id
        Clock.at = dt.datetime(2026, 12, 22, 0, 30, tzinfo=ET)
        self.run_job(self.checkout("b"))
        self.assertEqual(sorted(self.uploads), [t["id"] for t in BANK])

    def test_job_dies_right_after_the_upload(self):
        def upload(video, plan, publish_at=None, privacy="public"):
            self.uploads.append(plan["id"])
            raise KeyboardInterrupt
        with mock.patch.object(make_video, "upload", upload), self.assertRaises(KeyboardInterrupt):
            self.run_job(self.checkout("a"))
        self.run_job(self.checkout("b"))
        self.assertEqual(len(self.uploads), 5)
        self.assert_no_repeats()

    def test_no_upload_when_the_claim_cannot_be_saved(self):
        hook = os.path.join(self.remote, "hooks", "pre-receive")
        with open(hook, "w") as f:
            f.write("#!/bin/sh\nexit 1\n")
        os.chmod(hook, 0o755)
        self.assertEqual(self.run_job(self.checkout("a")), 1)
        self.assertEqual(self.uploads, [])

    def test_failed_upload_goes_back_in_the_bank(self):
        before = self.on_main()
        with mock.patch.object(make_video, "upload", side_effect=RuntimeError("quota")):
            self.assertEqual(self.run_job(self.checkout("a")), 1)
        after = self.on_main()
        self.assertEqual(after["topics"], before["topics"])
        self.assertEqual(after["history"], before["history"])
        self.assertEqual(after["state"]["used"], [])
        self.assertEqual(after["state"]["cycle_i"], 0)

    def test_uncertain_upload_is_not_retried(self):
        with mock.patch.object(make_video, "upload", side_effect=make_video.UploadUncertain("reset")):
            self.assertEqual(self.run_job(self.checkout("a")), 1)
        self.run_job(self.checkout("b"))
        self.assertNotIn("plan-1", self.uploads)
        self.assertEqual(len(self.uploads), 4)

    def test_posted_plan_cannot_be_forced_by_id(self):
        self.run_job(self.checkout("a"), "--id", "plan-1")
        self.assertNotEqual(self.run_job(self.checkout("b"), "--id", "plan-1"), 0)
        self.assertEqual(self.uploads, ["plan-1"])

    def test_slot_that_passes_during_the_render(self):
        Clock.at = dt.datetime(2026, 12, 21, 15, 56, tzinfo=ET)
        self.render_minutes = 35
        make = argparse.Namespace(id=None, no_upload=False, privacy="public")
        with mock.patch.multiple(ledger, HERE=self.checkout("a")):
            make_video.produce_one(make, "2026-12-21T21:30:00Z")
        self.assertIsNone(self.publish_at)

    def test_window_closes_during_the_render(self):
        Clock.at = dt.datetime(2026, 12, 21, 20, 59, tzinfo=ET)
        self.render_minutes = 40
        self.assertEqual(self.run_job(self.checkout("a"), "--count", "1"), 0)
        self.assertEqual(self.uploads, [])
        self.assertEqual(len(self.on_main()["topics"]), len(BANK))


class UploaderExitCodes(unittest.TestCase):
    def code(self, error):
        try:
            import httplib2
            import youtube_upload
            from google.auth.exceptions import RefreshError
            from googleapiclient.errors import HttpError
        except ImportError:
            self.skipTest("google packages not installed")
        exc = {"400": lambda: HttpError(httplib2.Response({"status": 400}), b"{}"),
               "503": lambda: HttpError(httplib2.Response({"status": 503}), b"{}"),
               "auth": lambda: RefreshError("invalid_grant"), "reset": lambda: ConnectionResetError()}[error]()
        with mock.patch.object(youtube_upload, "upload", side_effect=exc), \
                mock.patch.object(sys, "argv", ["x", __file__, "--title", "t"]), \
                mock.patch.object(sys, "stderr"), self.assertRaises(SystemExit) as e:
            youtube_upload.main()
        return e.exception.code

    def test_only_certain_failures_free_the_plan(self):
        self.assertEqual([self.code(e) for e in ("400", "auth", "503", "reset")], [1, 1, 3, 3])


if __name__ == "__main__":
    unittest.main()
