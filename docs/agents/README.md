# Bộ khung làm việc cho agent

Dùng chung cho Codex và Claude Code. Phần lớn được chuyển từ `votuandi/luna-calendar` và chỉnh cho Vén Khéo. Cần Python 3.11 trở lên cho các script quản lý.

## Bắt đầu

Từ gốc repo:

```bash
python3 scripts/agents/setup.py
python3 scripts/agents/verify.py
python3 scripts/agents/test_setup.py
python3 scripts/agents/test_workflow.py
python3 scripts/agents/test_evidence_tools.py
```

`setup.py` chỉ đồng bộ adapter và cấu hình từ tệp trong repo; không tải gì từ internet. Trên Windows dùng `py -3` nếu cần.

- **Claude Code** đọc `CLAUDE.md` (trỏ tới `AGENTS.md`), `.claude/skills/`, `.claude/agents/` và `.mcp.json`.
- **Codex** đọc `AGENTS.md`, `.agents/skills/` (kèm `agents/openai.yaml` của từng skill), `.codex/config.toml` và `.codex/agents/`.
- Chạy qua launcher để áp dụng lựa chọn MCP cá nhân: `python3 scripts/agents/run.py claude` hoặc `... codex`.
- Codex chỉ nạp `.codex/config.toml` và `.codex/agents/` khi repo được đánh dấu tin cậy. Lần đầu mở Codex ở gốc repo, chọn tin cậy thư mục này; nếu lỡ từ chối, thêm `[projects."<đường dẫn repo>"]` với `trust_level = "trusted"` vào `~/.codex/config.toml`.

### Hai client dùng như nhau

| Việc | Claude Code | Codex |
| --- | --- | --- |
| Hợp đồng dự án | `CLAUDE.md` → `AGENTS.md` | `AGENTS.md` |
| Gọi skill | `/venkheo-ui-review`, hoặc để agent tự chọn | `$venkheo-ui-review`, hoặc để agent tự chọn |
| Runner (chỉ chạy khi gọi rõ) | `/run-story-next` | `$run-story-next` |
| Chặn tự gọi runner | `disable-model-invocation: true` trong adapter | `allow_implicit_invocation: false` trong `agents/openai.yaml` |
| Giao một task cho worker | Runner tự làm; tay: "Dùng subagent story-worker với brief …" | Runner tự làm; tay: "Spawn agent story-worker với brief …" |
| Review độc lập | "Dùng subagent story-reviewer review US-05, base `<sha>`, head `<sha>`" | "Spawn agent story-reviewer review US-05, base `<sha>`, head `<sha>`" |
| Đóng subagent | Tự kết thúc khi trả kết quả; không gửi tiếp là xong | Đóng agent thread sau khi đọc kết quả |
| Giới hạn của reviewer | Chỉ có Read, Grep, Glob, Bash; model `sonnet` | `sandbox_mode = "read-only"`, `model_reasoning_effort = "medium"` |
| Đăng nhập MCP | Gõ `/mcp` trong phiên | `python3 scripts/agents/run.py codex mcp login <server>` |
| Xem MCP đang bật | `/mcp` | `python3 scripts/agents/run.py codex mcp list` |

Mỗi subagent có một nguồn duy nhất trong `config/agents/subagents/` (`story-worker.md`, `story-reviewer.md`); `setup.py` sinh bản Claude và bản Codex, `verify.py` báo lỗi nếu một bản bị sửa tay. Muốn reviewer Codex chạy model rẻ hơn, đặt `model` trong `~/.codex/agents/story-reviewer.toml` của máy mình thay vì sửa repo. Codex cũng có lệnh `/review` sẵn, nhưng lệnh đó không biết AC và test vector của story.

## Các lớp của bộ khung

| Lớp | Ở đâu | Tác dụng |
| --- | --- | --- |
| Hợp đồng | `AGENTS.md` | Nạp mọi phiên: stack, 9 quy tắc, bảng chọn skill |
| Quy tắc | `docs/agents/rules.md` | Cấu trúc mã, chất lượng, tiết kiệm ngữ cảnh, kiểm chứng |
| Playbook | `docs/agents/playbooks/` | Cách làm từng loại việc |
| Skill dự án | `.agents/skills/venkheo-*` | Vỏ mỏng trỏ tới playbook |
| Skill bên ngoài | `.agents/skills/` (đã ghim) | Kiến thức Expo, React Native, RevenueCat, thiết kế |
| Điều phối | `run-story-next`, `run-story-auto`, `scripts/agents/workflow.py` | Nhận task, lưu tiến độ, cổng merge |
| Dữ liệu chuẩn | `docs/stories/`, `spec/test-vectors.json`, `design/` | Mỗi story một tệp, ví dụ tính tay, mockup và token |
| CI | `.github/workflows/` | `verify` kiểm bộ agent; `app-checks` kiểm app khi đã có `package.json` |

## Skill

Skill của dự án (6):

| Skill | Playbook | Dùng khi |
| --- | --- | --- |
| `venkheo-story-delivery` | `story-delivery.md` | Làm một task trong backlog |
| `venkheo-calc-correctness` | `calc-correctness.md` | Viết, test hoặc review hàm tính |
| `venkheo-new-module` | `new-module.md` | Thêm một module theo khuôn chung |
| `venkheo-ui-review` | `ui-and-design.md` | Dựng hoặc soát một màn hình |
| `venkheo-purchase-validation` | `purchases.md` | Gói bán, lớp quyền, quảng cáo |
| `venkheo-review-and-debug` | `review-and-debug.md` | Review diff, tìm nguyên nhân lỗi |

Skill điều phối (4), chỉ chạy khi gọi rõ: `setup-repo`, `run-story-next`, `run-story-auto`, `regression-ios`.

Skill bên ngoài (16), giữ nguyên văn và ghim theo commit trong `.agents/skills.lock.json`:

| Nguồn | Skill |
| --- | --- |
| Expo | `expo-overview`, `expo-project-structure`, `expo-router`, `expo-native-ui`, `expo-ui`, `expo-design-system`, `expo-animation`, `expo-dev-client`, `eas-app-stores` |
| Callstack | `react-native-best-practices`, `react-native-testing` |
| Appllama | `appllama-app-design-skill` |
| RevenueCat | `integrate-revenuecat`, `revenuecat-entitlements-gate`, `revenuecat-purchase-flow`, `revenuecat-testing-setup` |

Không đưa vào so với Luna: `expo-module`, `eas-workflows`, `appllama-usage`, và các skill riêng của lịch âm. Mô tả của mỗi skill được nạp vào mọi phiên, nên chỉ giữ skill bản 1.0 thật sự dùng.

Skill nên cân nhắc thêm khi tới lúc cần (chưa đưa vào repo):

| Skill | Nguồn | Khi nào |
| --- | --- | --- |
| `agent-device`, `dogfood` | `callstackincubator/agent-skills` | Muốn agent tự bấm thử app và săn lỗi; cần cài CLI `agent-device`. Không dùng cùng lúc với Maestro MCP |
| `eas-simulator` | `expo/skills` | Cần chạy iOS trên máy ảo đám mây khi chưa có Mac; tính năng thử nghiệm, có thể tốn phí EAS |
| `eas-update` | `expo/skills` | Sau khi phát hành, để sửa lỗi JS không cần gửi lại store |
| `expo-upgrade` | `expo/skills` | Khi nâng SDK |
| `rc-one-time-products`, `revenuecat-troubleshoot` | `RevenueCat/ai-toolkit` | Khi làm US-11 phần 2 trên Android, hoặc khi sản phẩm không tải được |
| `revenuecat-ad-tracking` | `RevenueCat/ai-toolkit` | Nếu chọn AdMob và muốn xem doanh thu quảng cáo cạnh doanh thu gói |

Cách thêm: chép đúng thư mục skill ở một commit cố định vào `.agents/skills/`, ghi nguồn, commit và SHA-256 từng tệp vào `skills.lock.json`, rồi chạy `setup.py` và `verify.py`.

## MCP

Nguồn cấu hình là `config/agents/mcp.json`; `setup.py` sinh `.mcp.json`, `.codex/config.toml` và `.claude/settings.json`. Không có token trong repo.

| Server | Mặc định | Bật khi | Điều kiện |
| --- | --- | --- | --- |
| Context7 | Bật | Tra tài liệu thư viện đúng phiên bản | Không |
| Expo | Tắt | Dựng dự án, lỗi build, tra tài liệu Expo | Tài khoản Expo, OAuth |
| Maestro | Tắt | Chỉ khi cần thao tác thử hoặc dò màn hình tương tác. Kiểm AC hằng ngày chạy Maestro CLI qua `run-check` (`verification.md`), không cần MCP | Maestro CLI, Java, máy ảo đang chạy |
| RevenueCat | Tắt | US-11 phần 2 | OAuth vào đúng dự án |
| Appllama | Tắt | Nghiên cứu một khoảng trống UX cụ thể | Tài khoản Pro, tốn credit; tối đa 10 lời gọi trả phí mỗi task |
| GitHub | Tắt | Khi `gh` hoặc connector sẵn có không đủ | Biến môi trường `VENKHEO_GITHUB_MCP_TOKEN` |

```bash
python3 scripts/agents/setup.py --enable maestro
python3 scripts/agents/setup.py --disable maestro
```

Lựa chọn cá nhân lưu trong tệp `.local` đã bị git bỏ qua. Bật server nào thì mọi phiên đều tốn thêm ngữ cảnh cho mô tả công cụ của nó, nên xong việc thì tắt.

## Giao việc

Gọi rõ một trong hai runner:

```text
/run-story-next
/run-story-auto
```

Codex dùng `$` thay `/`, ví dụ `$run-story-next flatform=android`. Tham số nền tảng: `flatform=android|ios|both`, mặc định `android`.

- `run-story-next`: tiếp tục task dở hoặc làm task kế tiếp, mở PR, review, sửa, rồi báo sẵn sàng. Chủ dự án merge.
- `run-story-auto`: như trên, tự merge khi đủ điều kiện rồi làm task kế trong phạm vi `Bản 1.0`. Không tự sang bản sau, không tự gửi store.

### Phiên điều phối và subagent

Khi gọi runner, phiên hiện tại thành phiên điều phối: nhận task, giao cho một `story-worker` mới, gọi `story-reviewer` cho từng vòng review, chờ CI, rồi merge (`auto`) hoặc báo sẵn sàng (`next`). Story, mockup, diff và log chỉ vào ngữ cảnh của subagent. Điều phối chỉ đọc kết quả ngắn (worker tối đa 25 dòng, reviewer tối đa 20 dòng khi đạt) và đầu ra `--brief` của `workflow.py`, nên phiên chạy được nhiều task mà ngữ cảnh không phình. Worker được giữ lại để sửa theo review, vì nó đã có ngữ cảnh mã; xong task thì đóng. Chi tiết: `playbooks/orchestrator.md`.

Các task chạy lần lượt, không song song: state có một lease, backlog xếp theo phụ thuộc, module mới cùng sửa sổ module và tệp ngôn ngữ, và chỉ có một máy ảo cho Maestro. Review chạy song song với CI.

Runner lưu tiến độ trên nhánh `automation/venkheo-state` với khóa 30 phút, nên phiên mới tiếp tục được task dở và hai phiên không làm trùng. Chi tiết: `playbooks/story-runner.md` và `playbooks/evidence-contract.md`.

Cũng có thể giao việc trực tiếp: "Làm US-05 theo backlog. Ánh xạ AC 1–7 với kiểm thử, ghi rõ phần chưa kiểm trên thiết bị."

Review độc lập: giao cho subagent `story-reviewer` ở client đang dùng (bảng ở trên). Cũng có thể cho hai client kiểm chéo: Claude Code viết, Codex review, hoặc ngược lại, mỗi bên một nhánh hoặc worktree.

## Bảo trì

- `verify.py`: frontmatter, độ dài mô tả skill (Codex giới hạn 1.024 ký tự), liên kết, adapter hai client, chính sách gọi rõ của runner ở cả hai client, subagent hai client khớp nguồn, cấu hình MCP, commit ghim và checksum của skill bên ngoài.
- Sửa reviewer ở `config/agents/subagents/`, rồi chạy `setup.py`. Không sửa `.claude/agents/` hay `.codex/agents/` bằng tay.
- `test_setup.py`, `test_workflow.py`: kiểm script cài đặt và runner với GitHub giả lập. `test_evidence_tools.py`: kiểm `plan`, `run-check`, `evidence-patch` và `--brief` trên repo git tạm.
- Khi thêm thư mục mã mới, cập nhật `evidence_policy.paths` trong `config/agents/workflow.json`; đường dẫn chưa phân loại sẽ chặn merge.
- Sửa hướng dẫn riêng của dự án trong `rules.md` và playbook. Không sửa nội dung skill bên ngoài.

## Tối ưu quy trình (12/11/2026)

| Trước | Bây giờ | Tiết kiệm |
| --- | --- | --- |
| Một phiên làm hết các task, ngữ cảnh lớn dần | Phiên điều phối và một worker mới cho mỗi task | Ngữ cảnh mỗi task bắt đầu từ đầu; điều phối chỉ giữ vài chục dòng mỗi task |
| Agent đọc `story-runner.md` và `evidence-contract.md` (khoảng 3.100 từ) ở mỗi lần chạy | Điều phối đọc `orchestrator.md` (khoảng 900 từ); worker không đọc hai tệp đó | Khoảng 2.200 từ mỗi lần chạy |
| Đọc lại `AGENTS.md`, `CLAUDE.md` dù đã nạp sẵn | Bỏ | Khoảng 1.000 từ mỗi lần chạy |
| Adapter bảo đọc `rules.md` mỗi lần nạp skill | Đọc một lần mỗi phiên, chỉ trước khi viết mã | Khoảng 950 từ mỗi skill nạp thêm; điều phối không đọc |
| Agent tự viết JSON kế hoạch và bằng chứng theo chính sách | `workflow.py plan` sinh khung; `run-check` ghi kết quả thật | Bớt đọc chính sách, bớt sai metadata, bớt vòng sửa |
| Đầu ra `npm test`, lint, build đổ vào ngữ cảnh | Log nằm trên đĩa; một dòng khi đạt, 30 dòng cuối khi thất bại | Phần lớn đầu ra kiểm tra, nhất là build native và Maestro |
| `claim`, `checkpoint` in toàn bộ state, kể cả kế hoạch và bằng chứng | `--brief` in khoảng 12 trường | Toàn bộ kế hoạch và bằng chứng ở mỗi lần gọi |
| Review lại toàn bộ diff ở mỗi vòng | Từ vòng 2 chỉ xem phần sửa và phát hiện cũ | Vòng 2 và 3 chỉ đọc phần sửa |
| Worker tự review rồi reviewer review lại | Chỉ reviewer review | Bỏ một vòng đọc diff |
| Hỏi trạng thái CI nhiều lần | Một lệnh `gh pr checks --watch` | Mỗi lần hỏi lại là một lượt gọi model |
| Commit cập nhật `ios-regression.md` mỗi task | Bỏ; `ios-regression-status` đọc sổ trên GitHub | Một commit và một lượt CI mỗi task |
| CI chạy cho mọi commit đã bị đẩy chồng | `concurrency` hủy lượt cũ trên PR | Thời gian chờ CI |
| Hướng dẫn nền tảng lặp ở 4 nơi | Một nơi: evidence contract | Bớt đọc và bớt mâu thuẫn |
| Phần cầu nối GitHub (Codex web) nằm trong story-runner | Tách sang `github-bridge.md`, chỉ đọc khi không có `gh` | Khoảng 450 từ mỗi lần đọc story-runner |

Giữ nguyên: test trước, toàn bộ test vector, lint, typecheck, Maestro có khẳng định theo AC, review độc lập, CI xanh, gate trực tiếp từ GitHub, merge squash có ghim head SHA, sổ nợ phát hành. Đó là những bước giữ chất lượng; bỏ chúng sẽ rẻ hơn lúc làm nhưng đắt hơn lúc sửa lỗi tính sai.
