# Resumable story runner

`run-story-next` delivers one task for **development merge** by the user.
Explicit `run-story-auto` authorizes normal guarded development merges and the
next implementation task in configured release scope. Neither runner authorizes
release/store submission, spend, branch bypass or weakening functional AC.

Read the [two-gate evidence contract](evidence-contract.md) and machine policy in
`config/agents/workflow.json`. Development readiness and release verification are
separate computed decisions. Full DoD/physical-device evidence still controls
release. Missing mandatory development runtime or failed tests still block merge.

## Recover before selecting work

Read AGENTS, CLAUDE, rules, remote backlog, workflow config and this protocol.
Inspect status (including new files/unpushed commits), remotes, worktrees, feature
branches and open PRs. Preserve useful/unrelated work; one writer per branch.

1. `python3 scripts/agents/workflow.py status` reads remote control state on
   `automation/venkheo-state`; never merge that branch into main.
2. A new session uses `new-owner`. Reuse ignored `.agents/workflow-owner.local.json`
   only when its session/run matches. Do not copy another live owner's ID.
3. An unexpired lease blocks a competing session. Expiry is eligibility for
   recovery, not proof another Codex thread died. Inspect tracked PR, commits,
   checks and local diff; do not pretend to enumerate other sessions or recover
   lost unpushed files. Do not skip the active task.
4. `claim --mode next|auto --owner OWNER` uses conditional Contents updates with
   expected blob SHA. On conflict re-read/re-evaluate, never force/overwrite.
   First claim creates the separate control branch from main if needed.
5. Resume recorded branch/PR before selecting anything new. Closed unmerged PRs
   require investigation. A confirmed merged PR is reconciled into the durable
   task ledger before the next selection. If state is missing but a branch/PR
   exists, recover its actual task/branch/head rather than duplicate work. Legacy
   branch names require deliberate guarded reconciliation; competing ambiguous
   runs need a real ownership decision.

Select the first unchecked backlog task in scope **excluding ledger entries whose
implementation is confirmed merged**. Do not skip dependencies/manual milestones.
`[x]` remains full release DoD, not development merge. Missing configured section
is an error. The unbounded ledger retains outstanding release checks even when
activity history is trimmed. On implementation scope completion report release
blockers separately; never call that release-ready by inference.

A same-thread `continue` restores task, mode and scope. A fresh explicit runner
invocation selects next/auto mode; it does not steal a live lease. No duplicate
task, implicit scope expansion or background daemon. New-thread auto needs an
explicit invocation. Setup alone does not start backlog work.

## Nine steps

| Step | Phase | Evidence/result |
| --- | --- | --- |
| 1 | scope | Exact checkbox/AC subset, dependencies, full release DoD and live diff scope |
| 2 | baseline | Existing implementation/tests, failing baseline and relevant domain guidance |
| 3 | plan | Complete AC → check → platform → development/release mapping; policy classifies every path |
| 4 | tests | AC-derived tests; failing calculation/regression examples first |
| 5 | implement | Small changes, useful WIP pushes and early Draft PR, recovery notes |
| 6 | verify | Real commands/results on final head; native build/runtime and assertion-bearing Maestro where required |
| 7 | review | Independent review when available/authorized; fix substantive findings and rerun affected checks |
| 8 | deliver | Accurate implementation/release notes, pushed commits, complete PR evidence |
| 9 | ci/ready | Fresh development gate, CI/reviews/mergeability/ownership; next hands off, auto merges only eligible head |

Follow [story delivery](story-delivery.md). No routine plan approval. At plan time
explicitly identify allowable release deferrals and development blockers. Never
convert a failed functional test to deferred. At verify time repair local ADB,
emulator, installed development app/build and Maestro configuration where allowed;
run reusable repository flows with real AC assertions. Startup/screenshot smoke
is only startup evidence. Detailed metadata/status requirements and native/platform
rules are in the evidence contract. Bundle export is not a native build/runtime.

App scaffolding belongs to the first checkbox. Preserve docs/design/agent files;
development merge requires the applicable native build/runtime (including iOS
when native iOS/config/dependencies change). Physical-device checks can wait only
where the policy permits. Full story/release DoD remains pending in that case.

## Checkpoints and leases

Lease is 30 minutes, renew at least every five minutes and before long operations.
`guard --owner OWNER` immediately precedes feature pushes, PR mutations and merge;
check again after long tests. An expired/replaced owner stops writing and reads
state before reclaiming. These cooperative guards do not replace GitHub access
controls or authorize changing another owner's work.

Use `checkpoint --owner OWNER --patch PATH` after meaningful changes, with patches
under ignored `.agents/workflow-cache/`. Record task, branch, base/head, PR, phase,
plan, actual results, next action, development blockers and structured release
validation. Do not save secrets or chain-of-thought. Push useful WIP; local dirty
changes are recoverable only if the checkout remains. Store durable evidence on
control state/PR/CI; label local-only artifacts accurately.

Final evidence uses `evidence_version: 2`, `plan`, `verification`, `review` and an
empty development `pending` list. Review carries head_sha, passed status, kind
self/independent and blocking_findings. The helper rejects legacy/missing/incomplete
metadata, unclassified paths, unsupported deferrals and stale head/review. Examples
and release update/migration commands: [evidence contract](evidence-contract.md).
`definition_of_done` is compatibility metadata, never the sole merge/release gate.

Run checks/review after the last source/docs commit. Subsequent source changes
invalidate plan/results/review. Evidence belongs on control state/PR, avoiding a
self-referential SHA commit loop. Never tick backlog DoD while release checks wait.
Planned stops checkpoint `paused`, `blocked` or `awaiting_merge` with `--release`;
keep the task active until GitHub confirms merge.

## Review and development merge gate

Independent review means the `story-reviewer` subagent of the current client
(Claude Code `.claude/agents/`, Codex `.codex/agents/`; same instructions,
read-only) or a separate session; record review `kind: independent`. When
neither ran, record `kind: self`.

Review actual AC and complete base-to-head diff. Findings identify file/line,
trigger and impact. Fix and rerun affected checks, at most configured review-fix
rounds (default three); unresolved substantive findings block development merge.
Label self-review honestly and never manufacture the author's GitHub approval.

`workflow.py gate` fetches live repo/base/branch/head, complete PR file list,
manifest presence, mergeability, current main, CI/statuses, required reviews and
all unresolved threads. Snapshot older than five minutes is invalid. Unknown
facts fail closed. Every observed CI result must pass; required `verify` and,
when a manifest exists at head, real app `app-checks` remain mandatory. Native
runtime requirements come from policy, not the smallest evidence list that passes.
GitHub approvals/protections remain required; agent review is not a substitute.

- Next: after development gate passes, report **ready for development merge**,
  head/checks/review and remaining release deferrals. Ready transition is allowed
  only after local development evidence passes; fresh live gate still applies.
  Save `awaiting_merge --release`. Never merge, enable deferred auto-merge or start
  a second task, even if CI later passes.
- Auto: `merge --owner OWNER` renews lease, fetches live facts, rechecks ownership,
  pins expected head SHA and requests a normal squash merge. Never admin bypass,
  force merge, suppress failed checks or enable unverified delayed auto-merge.
  Confirm PR `merged: true`; uncertain/time-out mutations require inspecting actual
  effects before retrying. Persist full task/release ledger, then refresh main and
  remote backlog and claim next eligible implementation task.
- Stop for mandatory development runtime, unknown scope, account/permission/product
  decisions, unresolved CI/review or competing leases. Report what blocks merge,
  what is legitimately deferred to release, remedies attempted and exact next action.
  Do not busy-loop for a human. No release while release gate fails.

## GitHub access on CLI and Codex web

The helper uses authenticated **`gh api`** when available. `gh auth status`
must succeed for the correct repo. Required operations include contents/ref
read/write, PR read/write/merge, CI reads and GraphQL reviews/threads. Do not
print tokens or commit them. A skill cannot supply missing cloud credentials,
network access, native devices or tools. Do not install a token from chat text.

Codex web can instead use connected GitHub tools. The agent must perform the
same state/lease/CAS protocol and live gates. Prefer the helper's optional file
bridge when tools can perform all requested operations:

```bash
python3 scripts/agents/workflow.py --bridge-dir .agents/workflow-cache/op-UNIQUE status
```

1. Use a **new directory for each operation**, including each status/heartbeat.
   Exit 75 returns a JSON request with method, endpoint, exact body, fingerprint
   and response path. The helper makes no network request in bridge mode.
2. Execute that exact operation through an authenticated connector. Read the
   tool schema first. For Contents updates preserve expected SHA; for merge
   preserve head SHA. Never replace a conditional update with a force ref move.
3. Write the actual HTTP-equivalent `{ "request_sha256": "...", "status": 200,
   "body": { ... } }` to the requested response path, then rerun the identical
   command. A known 404/409 uses the real status. Never fabricate missing fields
   or turn a permission/tool error into an empty successful response.
4. Repeat until completion. Prior replies replay deterministically. Do not send
   a mutation again when its matching successful reply is already stored. Each
   operation expires in five minutes; on expiry/conflict/ambiguous tool result,
   inspect actual remote effects and use a fresh directory. Never blindly retry
   a merge or treat an expired cached guard as current ownership.
5. Renew in a separate operation before bridge merge; its initial lease must
   cover the entire five-minute operation. State/UUID/time stay stable across
   replays; requests and responses are untracked disposable transport files.

Some connectors expose only normalized PR snapshots or do not expose GraphQL,
conditional Contents updates, branch creation or expected-head merging. **Do not
invent raw API responses.** Use authenticated `gh`, or a connector's equivalent
capabilities with complete factual evidence and the same guarded protocol. If
required live review/branch-rule information or a conditional mutation cannot be
established, checkpoint the blocker and pause before that operation. The skill
remains usable for development, but cannot promise merges on that environment.

Installation tests use a fake GitHub backend to test recovery/gates without
merging real app changes. They do not prove that every cloud connector or device
is configured. Keep summaries brief and task-focused to limit context overhead;
load domain references only when needed. No polling loop should wait forever.

## Platform development policy (user update 12/11/2026)

This policy supersedes earlier requirements that missing iOS native evidence always blocks development merge. Default flatform is android; ios and both are explicit options. All host checks/CI/review remain mandatory. Keep unselected-platform checks deferred with defer_reason=platform_not_selected; missing Mac/Xcode permits iOS deferral with defer_reason=missing_ios_host even for ios/both. Preserve reason, method, completion_condition and deadline before_release; never defer a failed check. Physical-device release debt may wait during emulator-first development. Release readiness still requires all original AC and both platforms. Track every outstanding iOS check on GitHub and use regression-ios on Mac. See docs/agents/ios-regression.md (from repo root).
