---
name: setup-repo
description: Prepare or repair the Vén Khéo development environment in a local checkout or Codex web environment. Use when explicitly asked to set up this repository, check prerequisites, or prepare it before implementing stories.
disable-model-invocation: true
---

# Set up Vén Khéo

Read `AGENTS.md`, `docs/agents/rules.md` and
`docs/agents/README.md`. Work from the repository root. Complete the setup,
report actual results, and leave the checkout ready for a story runner.

1. Inspect OS, `git status`, remotes and branch. Preserve unrelated edits and
   credentials. Check Python, Node and the existing package-manager files.
2. Require Python 3.11+. Choose Node from the repository's version pin and the
   installed Expo SDK's official requirements; consult current official Expo
   docs if no pin exists. Do not blindly install the newest Node. Prefer the
   existing user-level version manager; no machine-wide privilege changes.
3. If `package.json` exists, use its package manager and lockfile with frozen
   installation (`npm ci`, the matching Yarn immutable/frozen command, or pnpm
   frozen lockfile). Establish missing dependencies only when justified by repo
   configuration. Inspect lifecycle scripts before running unfamiliar code.
   If there is no app manifest, report **app not scaffolded** and continue agent
   setup. Scaffolding belongs to the first backlog task; do not silently create it.
4. Run, resolve setup defects, and rerun affected checks:

   ```bash
   python3 scripts/agents/setup.py
   python3 scripts/agents/verify.py
   python3 scripts/agents/test_setup.py
   python3 scripts/agents/test_workflow.py
   python3 scripts/agents/test_evidence_tools.py
   ```

   On Windows, `py -3` is an alternative after verifying its version. Generate
   adapters from canonical skills; do not edit generated adapters directly.
5. Inspect available GitHub access: authenticated `gh` or connected GitHub tools
   with repository read/write, PR, review and CI capabilities. Read
   `docs/agents/playbooks/story-runner.md` for state access. Verify access without
   exposing tokens. Missing credentials are a concrete blocker for PR automation;
   do not invent authorization or save secrets in git. Setup does not claim a
   story, create the control branch, implement a story or merge anything.
6. Inspect configured MCPs. Use working existing connections first. Enable only
   requested/needed services after their prerequisites are available. Account
   OAuth, paid jobs, signing and store actions follow the user's actual scope.
   Never enable permission bypass as a side effect of setup.
   In Codex, confirm the checkout is a trusted project; otherwise
   `.codex/config.toml` and the `story-reviewer` agent in `.codex/agents/` are
   not loaded. Report it as a blocker with the fix from `docs/agents/README.md`.
   Confirm both subagents (`story-worker`, `story-reviewer`) are discoverable in
   the current client; the runners depend on them.
7. Run the app's existing type/lint/test checks if present. Check ADB/Maestro,
   connected Android devices, and Xcode/iOS tooling only where applicable.
   Codex web/Linux cannot supply a real iPhone or Xcode by assumption. Record
   missing native/device capabilities as pending; they do not prevent offline
   code work, but can prevent a story meeting its definition of done.
8. Report versions, package-manager choice, checks run and their outcomes,
   available GitHub/device capabilities, tracked changes and remaining blockers.
   If files needed fixing, validate and describe them. Do not push setup changes
   without authorization in the active task. Suggest the exact invocation for
   the current client when the environment is ready: `$run-story-next` or
   `$run-story-auto` in Codex, `/run-story-next` or `/run-story-auto` in Claude Code.

Load only task-relevant skills. Do not clone upstream skill packs or reread all
skills during every setup. A missing dependency is not a reason to modify AC,
disable tests or declare device validation complete.
