---
name: run-story-auto
description: "Explicitly run Vén Khéo's resumable backlog loop: recover unfinished work, implement each task with the nine-step workflow, create and review PRs, fix findings, merge only eligible PRs, and continue within the configured release scope."
disable-model-invocation: true
---

# Run the resumable Vén Khéo story workflow

Read `AGENTS.md`, `docs/agents/rules.md`, then the shared
[story runner protocol](../../../docs/agents/playbooks/story-runner.md) and
[two-gate evidence contract](../../../docs/agents/playbooks/evidence-contract.md).
Use all nine steps, state/lease/CAS protocol, actual AC evidence, review and live
GitHub gates. CI alone is never sufficient.

Recover GitHub state, branch/PR, unpushed commits, uncommitted diff and new files
before selecting work. Resume the existing task with an available lease; never
duplicate work or infer that another live session stopped. Preserve valid work.
Checkpoint meaningful steps and renew ownership at least every five minutes.

Development merge follows the platform selection below. Preserve all AC and full release DoD; missing untested iOS may be deferred, never failed tests. Unknown diff scope still blocks merge.

Review/fix within configured rounds and rerun checks on final head. Use real
passed/failed/blocked/deferred/not_applicable metadata, not invented device passes.
Store complete release obligations in the authoritative unbounded GitHub task
ledger, never only local notes or truncated history. Keep overall backlog DoD
unchecked while release validation remains. A merged task's implementation is not
selected again merely because its release DoD checkbox remains unchecked.

Explicit invocation authorizes feature branch pushes, early Draft PRs, review fixes
and guarded normal development merges, followed by the next eligible implementation
task in configured release scope (default Bản 1.0). Set mode `auto` only with an
available lease. Do not expand scope, deploy, submit to stores or spend implicitly.

Immediately before merge, use `workflow.py merge --owner OWNER`: live ownership,
CI/reviews/mergeability, expected head SHA, normal squash only. No admin/force bypass
or unverified deferred auto-merge. Confirm PR really merged; persist its complete
release checklist in the ledger, refresh main/backlog, then continue. Crash recovery
must reconcile confirmed merges rather than duplicate implementation.

When implementation scope is complete, report release gate blockers separately.
Never call the product release-ready or publish with deferred mandatory validation.

Stop for development blockers, missing mandatory native/account/permission/product
decisions, unresolved CI/review or another live lease. Attempt authorized local
configuration repairs first. Save/push useful progress, checkpoint/release and name
merge blockers separately from allowed release deferrals and exact next actions.
Do not skip the blocked task or wait indefinitely for a person.

An active agent can run this workflow; it is not a background service. A same-thread
`continue` restores recorded mode/scope/task. In a new thread invoke the runner
explicitly. Schema-1 checkpoints require reassessment; missing evidence never
becomes ready automatically. Unpushed edits are recoverable only in their checkout.

## Chọn nền tảng kiểm chứng

Tham số skill: `flatform=android|ios|both` (giữ đúng tên `flatform`). Bỏ trống hoặc không truyền: `android`.
Ví dụ `$run-story-next flatform=ios`, `$run-story-auto flatform=android`, `$run-story-auto flatform=both`.
Đây là tham số của từng skill, không tạo command `run-story-next-auto` mới.
Chuyển sang helper bằng `claim --mode next|auto --owner OWNER --flatform android|ios|both`.
Trên `continue`, đọc và truyền lại flatform đã lưu; một invocation mới dùng giá trị được yêu cầu hoặc default android.

Host typecheck/lint/unit/fixtures/review/CI và ownership luôn bắt buộc. Chỉ runtime/build trên nền tảng đã chọn cần chạy trong lượt development này. Giữ đầy đủ checks của cả hai nền tảng trong plan; phần chưa chọn dùng `deferred`, `defer_reason: platform_not_selected` cùng reason/method/completion_condition/deadline before_release. Thiếu Mac/Xcode được phép dùng `defer_reason: missing_ios_host` cho iOS dù chọn ios/both, không chặn development merge; không gọi đó là PASS.
Không chuyển một kiểm tra đã failed sang deferred. Không bỏ kiểm chứng tài khoản/signing cần authorization. Android/iPhone thật còn thiếu được lưu deferred đến trước release trong giai đoạn dev emulator.
Trước merge lưu đầy đủ debt theo task/PR/head/check/AC vào state GitHub; khi merge helper chép toàn bộ vào tasks ledger. Cập nhật notes vào `docs/agents/ios-regression.md`. Dùng `$regression-ios` trên Mac để trả debt. Release gate vẫn cần cả hai nền tảng và full DoD; backlog checkbox chưa tick khi còn debt.
