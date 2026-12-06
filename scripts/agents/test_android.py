#!/usr/bin/env python3
"""Regression checks for android.py flow selection and JUnit summary, no device needed."""
import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("android", ROOT / "scripts/agents/android.py")
android = importlib.util.module_from_spec(spec)
spec.loader.exec_module(android)

FLOW_MAP = {
    "flows/smoke.yaml": ["src/app/_layout.tsx"],
    "flows/lai-san.yaml": ["src/modules/lai-san/", "src/core/money.ts"],
    "flows/records.yaml": ["src/screens/saved/"],
}


class SelectTests(unittest.TestCase):
    def test_story_change_runs_its_flow_plus_smoke(self):
        self.assertEqual(android.select_flows(FLOW_MAP, ["src/modules/lai-san/calc.ts"]),
                         ["flows/lai-san.yaml", "flows/smoke.yaml"])

    def test_unrelated_change_runs_smoke_only(self):
        self.assertEqual(android.select_flows(FLOW_MAP, ["docs/backlog.md"]), ["flows/smoke.yaml"])

    def test_editing_a_flow_runs_it(self):
        self.assertIn("flows/records.yaml", android.select_flows(FLOW_MAP, ["tests/maestro/flows/records.yaml"]))

    def test_shared_paths_and_all_flag_run_everything(self):
        self.assertEqual(android.select_flows(FLOW_MAP, ["tests/maestro/common/launch.yaml"]), sorted(FLOW_MAP))
        self.assertEqual(android.select_flows(FLOW_MAP, ["package.json"]), sorted(FLOW_MAP))
        self.assertEqual(android.select_flows(FLOW_MAP, [], run_all=True), sorted(FLOW_MAP))

    def test_every_flow_is_mapped_and_has_no_screenshot(self):
        flow_map = json.loads((ROOT / "tests/maestro/flows.json").read_text(encoding="utf-8"))
        for flow in (ROOT / "tests/maestro/flows").glob("*.yaml"):
            self.assertIn(f"flows/{flow.name}", flow_map, flow.name)
            self.assertNotIn("takeScreenshot", flow.read_text(encoding="utf-8"), flow.name)


class NameTests(unittest.TestCase):
    def test_flow_name_forms(self):
        for arg in ["smoke", "smoke.yaml", "flows/smoke.yaml", "tests/maestro/flows/smoke.yaml"]:
            self.assertEqual(android.flow_name(arg), "flows/smoke.yaml")


class JunitTests(unittest.TestCase):
    def test_summary_counts_failures_and_missing_reports(self):
        with tempfile.TemporaryDirectory() as tmp:
            ok = Path(tmp) / "a.xml"
            ok.write_text('<testsuites><testsuite><testcase name="smoke"/>'
                          '<testcase name="lai-san"><failure message="Element not found: id lai-san-price"/></testcase>'
                          '</testsuite></testsuites>')
            total, failed = android.junit_summary([ok, Path(tmp) / "missing.xml"])
        self.assertEqual(total, 2)
        self.assertEqual(failed, ["lai-san: Element not found: id lai-san-price", "missing.xml: no report"])


if __name__ == "__main__":
    unittest.main()
