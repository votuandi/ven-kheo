---
name: run-story-next
description: Resume Vén Khéo's unfinished tracked task or implement the next eligible backlog task using the nine-step workflow, open a PR, review and fix it, then report merge readiness to the user. Invoke explicitly for one task; never merge automatically.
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

Explicit invocation authorizes feature branch pushes, an early Draft PR and review
fixes for **one** task. Set mode `next`. Once development evidence passes, transition
to Ready as appropriate, check live gates, checkpoint `awaiting_merge --release`,
and report **ready for development merge** with pending release validation.
Never merge, enable automatic merge or start a second task. Stop even when CI
subsequently becomes green. The user merges this task.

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
