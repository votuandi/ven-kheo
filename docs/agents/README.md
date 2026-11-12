# Bộ khung làm việc cho agent

Dùng chung cho Codex và Claude Code. Phần lớn được chuyển từ `votuandi/luna-calendar` và chỉnh cho Vén Khéo. Cần Python 3.11 trở lên cho các script quản lý.

## Bắt đầu

Từ gốc repo:

```bash
python3 scripts/agents/setup.py
python3 scripts/agents/verify.py
python3 scripts/agents/test_setup.py
python3 scripts/agents/test_workflow.py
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
| Review độc lập | "Dùng subagent story-reviewer review US-05, base `<sha>`, head `<sha>`" | "Spawn agent story-reviewer review US-05, base `<sha>`, head `<sha>`" |
| Giới hạn của reviewer | Chỉ có Read, Grep, Glob, Bash; model `sonnet` | `sandbox_mode = "read-only"`, `model_reasoning_effort = "medium"` |
| Đăng nhập MCP | Gõ `/mcp` trong phiên | `python3 scripts/agents/run.py codex mcp login <server>` |
| Xem MCP đang bật | `/mcp` | `python3 scripts/agents/run.py codex mcp list` |

Reviewer có một nguồn duy nhất là `config/agents/subagents/story-reviewer.md`; `setup.py` sinh bản Claude và bản Codex, `verify.py` báo lỗi nếu một bản bị sửa tay. Muốn reviewer Codex chạy model rẻ hơn, đặt `model` trong `~/.codex/agents/story-reviewer.toml` của máy mình thay vì sửa repo. Codex cũng có lệnh `/review` sẵn, nhưng lệnh đó không biết AC và test vector của story.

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
| Maestro | Tắt | Kiểm AC giao diện trên máy ảo | Maestro CLI, Java, máy ảo đang chạy |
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

Runner lưu tiến độ trên nhánh `automation/venkheo-state` với khóa 30 phút, nên phiên mới tiếp tục được task dở và hai phiên không làm trùng. Chi tiết: `playbooks/story-runner.md` và `playbooks/evidence-contract.md`.

Cũng có thể giao việc trực tiếp: "Làm US-05 theo backlog. Ánh xạ AC 1–7 với kiểm thử, ghi rõ phần chưa kiểm trên thiết bị."

Review độc lập: giao cho subagent `story-reviewer` ở client đang dùng (bảng ở trên). Cũng có thể cho hai client kiểm chéo: Claude Code viết, Codex review, hoặc ngược lại, mỗi bên một nhánh hoặc worktree.

## Bảo trì

- `verify.py`: frontmatter, độ dài mô tả skill (Codex giới hạn 1.024 ký tự), liên kết, adapter hai client, chính sách gọi rõ của runner ở cả hai client, subagent hai client khớp nguồn, cấu hình MCP, commit ghim và checksum của skill bên ngoài.
- Sửa reviewer ở `config/agents/subagents/`, rồi chạy `setup.py`. Không sửa `.claude/agents/` hay `.codex/agents/` bằng tay.
- `test_setup.py`, `test_workflow.py`: kiểm script cài đặt và runner với GitHub giả lập.
- Khi thêm thư mục mã mới, cập nhật `evidence_policy.paths` trong `config/agents/workflow.json`; đường dẫn chưa phân loại sẽ chặn merge.
- Sửa hướng dẫn riêng của dự án trong `rules.md` và playbook. Không sửa nội dung skill bên ngoài.
