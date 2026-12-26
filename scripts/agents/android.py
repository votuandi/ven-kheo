#!/usr/bin/env python3
"""Android helpers for Vén Khéo agents: one command, one line of output.

  doctor [--fix]      check emulator, Metro and adb reverse; --fix repairs what it can
  build [--force]     dev build on the emulator, skipped when the native fingerprint is unchanged
  maestro [--base REF | --all | FLOW...]
                      run the flows affected by the diff (plus smoke) in one Maestro run,
                      JUnit report on disk, one summary line

Run them through `workflow.py run-check` for evidence, e.g.
  run-check android-maestro "python3 scripts/agents/android.py maestro" --device emulator-5554 ...
    --artifact .agents/evidence/maestro/junit.xml
build and maestro wait for the machine-wide emulator lock (device_lock.py): one emulator is
shared with 1001bode, listening-studio and luna-calendar.
Machine defaults (serial, ports) come from env: VENKHEO_SERIAL, VENKHEO_METRO_PORT, VENKHEO_FEE_PORT.
"""
import argparse
import json
import os
import subprocess
import sys
import urllib.request
import xml.etree.ElementTree as ET
from fnmatch import fnmatch
from pathlib import Path

import device_lock

ROOT = Path(__file__).resolve().parents[2]
APP_ID = "com.venkheo.app"
SERIAL = os.environ.get("VENKHEO_SERIAL", "emulator-5554")
METRO_PORT = os.environ.get("VENKHEO_METRO_PORT", "8090")
FEE_PORT = os.environ.get("VENKHEO_FEE_PORT", "8092")
OUT = ROOT / ".agents/evidence/maestro"
LOGS = ROOT / ".agents/evidence/logs"
BUILD_STAMP = ROOT / ".agents/evidence/android-build.json"
FLOWS_MAP = ROOT / "tests/maestro/flows.json"
ALWAYS = ["flows/smoke.yaml"]
# Flows that need a fee server in a given state; they run through fees-remote.sh.
REMOTE_FEE_FLOWS = {"flows/fees-offline.yaml", "flows/fees-update.yaml"}
# Flows that need a system font scale (adb), run in their own Maestro call and restored after.
FONT_SCALE_FLOWS = {"flows/tabs.yaml": "2.0"}
# Changes to these always run every flow.
RUN_ALL_PATHS = ["package.json", "app.config.ts", "tests/maestro/common/", "scripts/agents/android.py"]


def sh(args, **kw):
    return subprocess.run(args, cwd=ROOT, capture_output=True, text=True, **kw)


def adb(*args):
    return sh(["adb", "-s", SERIAL, *args])


# ---------- flow selection ----------

def matches(path, pattern):
    if pattern.endswith("/"):
        return path.startswith(pattern)
    return path == pattern or fnmatch(path, pattern)


def select_flows(flow_map, changed, run_all=False):
    """Return flows (relative to tests/maestro) to run for the changed paths."""
    if run_all or any(matches(p, pat) for p in changed for pat in RUN_ALL_PATHS):
        return sorted(flow_map)
    picked = set(ALWAYS)
    for flow, patterns in flow_map.items():
        if f"tests/maestro/{flow}" in changed or any(matches(p, pat) for p in changed for pat in patterns):
            picked.add(flow)
    return sorted(picked)


def flow_name(arg):
    """Accept `smoke`, `smoke.yaml`, `flows/smoke.yaml` or `tests/maestro/flows/smoke.yaml`."""
    name = Path(arg).name
    return f"flows/{name if name.endswith('.yaml') else name + '.yaml'}"


def changed_paths(base):
    merge_base = sh(["git", "merge-base", base, "HEAD"]).stdout.strip() or base
    out = sh(["git", "diff", "--name-only", merge_base]).stdout  # committed + working tree
    return [line for line in out.splitlines() if line]


# ---------- JUnit ----------

def junit_summary(paths):
    total, failed = 0, []
    for path in paths:
        if not path.exists():
            failed.append(f"{path.name}: no report")
            continue
        for case in ET.parse(path).getroot().iter("testcase"):
            total += 1
            if case.find("failure") is not None or case.find("error") is not None:
                node = case.find("failure") if case.find("failure") is not None else case.find("error")
                reason = (node.get("message") or node.text or "").strip().splitlines()
                failed.append(f"{case.get('name')}: {reason[0][:160] if reason else 'failed'}")
    return total, failed


# ---------- commands ----------

def metro_running():
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{METRO_PORT}/status", timeout=2) as r:
            return b"packager-status:running" in r.read()
    except OSError:
        return False


def doctor(fix):
    problems, fixed = [], []
    devices = sh(["adb", "devices"]).stdout
    if f"{SERIAL}\tdevice" not in devices:
        problems.append(f"{SERIAL} not attached (start the emulator / adb relay; never adb kill-server)")
    else:
        if sh(["adb", "-s", SERIAL, "shell", "pm", "path", APP_ID]).returncode != 0:
            problems.append(f"{APP_ID} not installed (run: android.py build)")
        reverse = adb("reverse", "--list").stdout
        for port in (METRO_PORT, FEE_PORT):
            if f"tcp:{port} tcp:{port}" not in reverse:
                if fix and adb("reverse", f"tcp:{port}", f"tcp:{port}").returncode == 0:
                    fixed.append(f"reverse {port}")
                else:
                    problems.append(f"adb reverse tcp:{port} missing")
    if not metro_running():
        if fix:
            LOGS.mkdir(parents=True, exist_ok=True)
            env = {k: v for k, v in os.environ.items() if k != "CI"}  # CI=1 disables reload
            env.setdefault("EXPO_PUBLIC_FEE_CONFIG_URL", f"http://127.0.0.1:{FEE_PORT}/fees.json")
            log = open(LOGS / "metro.log", "ab")
            subprocess.Popen(["npx", "expo", "start", "--dev-client", "--port", METRO_PORT],
                             cwd=ROOT, env=env, stdout=log, stderr=log, stdin=subprocess.DEVNULL,
                             start_new_session=True)
            fixed.append(f"started Metro {METRO_PORT} (log .agents/evidence/logs/metro.log)")
        else:
            problems.append(f"Metro {METRO_PORT} not running")
    status = "ok" if not problems else "problems"
    print(f"doctor: {status}" + (f"; fixed: {', '.join(fixed)}" if fixed else "")
          + (f"; {'; '.join(problems)}" if problems else ""))
    return 0 if not problems else 1


def fingerprint():
    out = sh(["npx", "@expo/fingerprint", "fingerprint:generate", "--platform", "android"])
    if out.returncode != 0:
        return None
    return json.loads(out.stdout)["hash"]


def build(force):
    fp = fingerprint()
    stamp = json.loads(BUILD_STAMP.read_text()) if BUILD_STAMP.exists() else {}
    installed = sh(["adb", "-s", SERIAL, "shell", "pm", "path", APP_ID]).returncode == 0
    if not force and fp and installed and stamp.get("fingerprint") == fp and stamp.get("serial") == SERIAL:
        print(f"android-build: skipped, native fingerprint {fp[:12]} unchanged since {stamp.get('head', '?')[:8]}; "
              f"installed dev build reused (JS comes from Metro)")
        return 0
    proc = subprocess.run(["npx", "expo", "run:android", "--device", SERIAL, "--no-bundler"], cwd=ROOT)
    if proc.returncode == 0 and fp:
        head = sh(["git", "rev-parse", "HEAD"]).stdout.strip()
        BUILD_STAMP.parent.mkdir(parents=True, exist_ok=True)
        BUILD_STAMP.write_text(json.dumps({"fingerprint": fp, "serial": SERIAL, "head": head}))
    print(f"android-build: {'built' if proc.returncode == 0 else 'failed'} (fingerprint {fp[:12] if fp else '?'})")
    return proc.returncode


def maestro(base, run_all, explicit):
    flow_map = json.loads(FLOWS_MAP.read_text(encoding="utf-8"))
    if explicit:
        flows = sorted({flow_name(f) for f in explicit})
        unknown = [f for f in flows if f not in flow_map]
        if unknown:
            print(f"maestro: unknown flow {', '.join(unknown)}; known: {', '.join(sorted(flow_map))}")
            return 2
    else:
        flows = select_flows(flow_map, changed_paths(base), run_all)
    plain = [f for f in flows if f not in REMOTE_FEE_FLOWS and f not in FONT_SCALE_FLOWS]
    remote = [f for f in flows if f in REMOTE_FEE_FLOWS]
    scaled = [f for f in flows if f in FONT_SCALE_FLOWS]
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("junit*.xml"):
        old.unlink()
    reports, code = [], 0

    def run(batch, report):
        reports.append(report)
        cmd = ["maestro", "--device", SERIAL, "test", "-e", f"METRO_PORT={METRO_PORT}",
               "--format", "junit", "--output", str(report), "--test-output-dir", str(OUT / "debug"),
               *[f"tests/maestro/{f}" for f in batch]]
        return subprocess.run(cmd, cwd=ROOT).returncode

    if plain:
        code |= run(plain, OUT / "junit.xml")
    for flow in scaled:
        before = adb("shell", "settings", "get", "system", "font_scale").stdout.strip()
        adb("shell", "settings", "put", "system", "font_scale", FONT_SCALE_FLOWS[flow])
        try:
            code |= run([flow], OUT / f"junit-{Path(flow).stem}.xml")
        finally:
            restore = before if before and before != "null" else "1.0"
            adb("shell", "settings", "put", "system", "font_scale", restore)
    if remote:
        env = dict(os.environ, MAESTRO_OUT=str(OUT / "debug"), MAESTRO_JUNIT_DIR=str(OUT))
        code |= subprocess.run(["bash", "tests/maestro/fees-remote.sh", SERIAL, METRO_PORT, FEE_PORT], cwd=ROOT, env=env).returncode
        reports += [OUT / "junit-fees-offline.xml", OUT / "junit-fees-update.xml"]
    total, failed = junit_summary(reports)
    names = ", ".join(Path(f).stem for f in flows)
    if failed or code:
        print(f"maestro: FAILED {len(failed)}/{total} [{names}] — " + "; ".join(failed or [f"exit {code}"]))
        return code or 1
    print(f"maestro: passed {total}/{total} [{names}] report=.agents/evidence/maestro/junit*.xml")
    return 0


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    d = sub.add_parser("doctor"); d.add_argument("--fix", action="store_true")
    b = sub.add_parser("build"); b.add_argument("--force", action="store_true")
    m = sub.add_parser("maestro")
    m.add_argument("--base", default="origin/main"); m.add_argument("--all", action="store_true")
    m.add_argument("flows", nargs="*")
    a = p.parse_args(argv)
    if a.cmd == "doctor":
        return doctor(a.fix)
    with device_lock.hold(f"ven-kheo android.py {a.cmd}"):  # shared emulator and RAM
        if a.cmd == "build":
            return build(a.force)
        return maestro(a.base, a.all, a.flows)


if __name__ == "__main__":
    sys.exit(main())
