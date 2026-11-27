#!/usr/bin/env python3
"""Offline evidence helpers: plan skeleton, run-check and compact output."""
import json
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path

import evidence_tools
from evidence import evidence_gate

ROOT = Path(__file__).resolve().parents[2]
CONFIG = json.loads((ROOT / "config/agents/workflow.json").read_text(encoding="utf-8"))
STORY = "# US-77 Test\n\n## AC\n\n1. Một.\n2. Hai.\n3. Ba.\n"


def sh(cwd, *args):
    subprocess.run(args, cwd=cwd, check=True, capture_output=True)


class EvidenceToolsTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.repo = Path(self.temp.name)
        sh(self.repo, "git", "init", "-q", "-b", "main")
        sh(self.repo, "git", "config", "user.email", "t@example.com")
        sh(self.repo, "git", "config", "user.name", "t")
        (self.repo / "docs/stories").mkdir(parents=True)
        (self.repo / "docs/stories/US-77.md").write_text(STORY, encoding="utf-8")
        (self.repo / ".gitignore").write_text(".agents/\n", encoding="utf-8")
        sh(self.repo, "git", "add", "-A")
        sh(self.repo, "git", "commit", "-qm", "base")
        self.base = evidence_tools.git(self.repo, "rev-parse", "HEAD")

    def commit(self, path, text="x\n"):
        target = self.repo / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(text, encoding="utf-8")
        sh(self.repo, "git", "add", "-A")
        sh(self.repo, "git", "commit", "-qm", path)

    def plan(self, **kw):
        return evidence_tools.plan_skeleton(self.repo, CONFIG, self.base, "US-77", kw.pop("flatform", "android"), **kw)

    def test_logic_plan_lists_policy_checks_and_defers_only_device_checks(self):
        self.commit("src/modules/demo/calc.ts")
        result = self.plan()
        plan = result["patch"]["plan"]
        self.assertEqual(plan["scopes"], ["logic"])
        self.assertEqual(plan["ac_ids"], ["US-77-AC1", "US-77-AC2", "US-77-AC3"])
        self.assertEqual({c["id"] for c in plan["checks"]}, set(CONFIG["evidence_policy"]["scopes"]["logic"]["checks"]))
        self.assertEqual({c["id"] for c in result["verification"]["checks"]}, {"android-device", "ios-device"})
        self.assertEqual(set(result["map_ac_by_hand"]), {"unit", "fixtures", "invariants"})
        self.assertNotIn("android-device", result["run"])

    def test_completed_plan_passes_the_real_gate(self):
        self.commit("src/modules/demo/calc.ts")
        result = self.plan()
        for check in result["patch"]["plan"]["checks"]:
            check["ac_ids"] = check["ac_ids"] or ["US-77-AC1"]
        folder = self.repo / ".agents/cache"
        out = folder / "verification.json"
        out.parent.mkdir(parents=True)
        out.write_text(json.dumps(result["verification"]), encoding="utf-8")
        for cid in result["run"]:
            status, _ = evidence_tools.run_check(self.repo, CONFIG, out, cid, "true", folder / "logs")
            self.assertEqual(status, "passed")
        patch = evidence_tools.evidence_patch(result["patch"], json.loads(out.read_text(encoding="utf-8")))
        gate = evidence_gate({**patch, "pending": []}, CONFIG, time.time(), paths=["src/modules/demo/calc.ts"])
        self.assertTrue(gate["ready"], gate["reasons"])

    def test_unselected_ios_native_check_is_deferred_with_platform_reason(self):
        self.commit("app.config.ts")
        result = self.plan()
        deferred = {c["id"]: c for c in result["verification"]["checks"]}
        self.assertEqual(deferred["ios-build"]["defer_reason"], "platform_not_selected")
        self.assertIn("android-build", result["run"])

    def test_missing_mac_defers_ios_even_when_selected(self):
        self.commit("app.config.ts")
        result = self.plan(flatform="both", missing_ios_host=True)
        self.assertEqual({c["id"]: c.get("defer_reason") for c in result["verification"]["checks"]}["ios-build"], "missing_ios_host")

    def test_unclassified_path_fails_closed(self):
        self.commit("weird/place.txt")
        with self.assertRaisesRegex(ValueError, "Unclassified"):
            self.plan()

    def test_unknown_ac_number_is_rejected(self):
        self.commit("src/modules/demo/calc.ts")
        with self.assertRaisesRegex(ValueError, "not in story"):
            self.plan(ac_numbers=[1, 9])

    def test_failed_check_keeps_only_a_short_tail_and_full_log(self):
        self.commit("src/modules/demo/calc.ts")
        out = self.repo / ".agents/cache/verification.json"
        cmd = f"{sys.executable} -c \"[print(i) for i in range(500)]; raise SystemExit(3)\""
        status, summary = evidence_tools.run_check(self.repo, CONFIG, out, "unit", cmd, self.repo / ".agents/logs")
        self.assertEqual(status, "failed")
        self.assertLess(len(summary.splitlines()), evidence_tools.TAIL_LINES + 5)
        self.assertIn("499", summary)
        entry = json.loads(out.read_text(encoding="utf-8"))["checks"][0]
        log = self.repo / entry["artifacts"][0]
        self.assertEqual(len(log.read_text(encoding="utf-8").splitlines()), 500)

    def test_dirty_tree_is_refused(self):
        self.commit("src/modules/demo/calc.ts")
        (self.repo / "src/modules/demo/calc.ts").write_text("changed\n", encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "uncommitted"):
            evidence_tools.run_check(self.repo, CONFIG, self.repo / ".agents/v.json", "unit", "true", self.repo / ".agents/logs")

    def test_new_head_clears_stale_results_but_keeps_deferrals(self):
        self.commit("src/modules/demo/calc.ts")
        out = self.repo / ".agents/cache/verification.json"
        out.parent.mkdir(parents=True)
        out.write_text(json.dumps(self.plan()["verification"]), encoding="utf-8")
        evidence_tools.run_check(self.repo, CONFIG, out, "unit", "true", self.repo / ".agents/logs")
        self.commit("src/modules/demo/calc.ts", "y\n")
        _, summary = evidence_tools.run_check(self.repo, CONFIG, out, "lint", "true", self.repo / ".agents/logs")
        data = json.loads(out.read_text(encoding="utf-8"))
        self.assertIn("cleared 1 stale", summary)
        self.assertEqual({c["id"] for c in data["checks"]}, {"android-device", "ios-device", "lint"})
        self.assertTrue(all(c["tested_head_sha"] == data["head_sha"] for c in data["checks"]))

    def test_native_check_requires_build_metadata(self):
        self.commit("src/modules/demo/screen.tsx")
        with self.assertRaisesRegex(ValueError, "native"):
            evidence_tools.run_check(self.repo, CONFIG, self.repo / ".agents/v.json", "android-maestro", "true", self.repo / ".agents/logs")

    def test_brief_drops_plans_and_evidence(self):
        active = {"task": {"id": "us-03-abc", "title": "T"}, "phase": "verify", "lease": {"owner": "o", "expires_at": 1060},
                  "plan": {"checks": ["big"] * 50}, "verification": {"checks": ["big"] * 50}, "pending": []}
        small = evidence_tools.brief(active, now=1000)
        self.assertEqual(small["lease_seconds_left"], 60)
        self.assertNotIn("plan", small)
        self.assertNotIn("verification", small)


if __name__ == "__main__":
    unittest.main(verbosity=1)
