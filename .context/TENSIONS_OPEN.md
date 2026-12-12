# Tensions Open

## T-001 — control_mode lệch manual execution-mode và profile gõ phím

- Status: open
- Severity: medium
- Không chặn slice này. Người dùng đã khóa `control_mode`, delay gõ 20ms, và yêu cầu code sau phản biện.
- Không sửa các đoạn `[manual]`.

### Xung đột

`.context/modules/TTS_PROVIDER_ADAPTERS.md` yêu cầu worker delay theo profile WPM (typing 40–70) và JobRunner route qua execution-mode handler, không hard-code nhánh preview/official.

`.context/modules/BROWSER_SERVICE.md` vẫn ghi M2 chỉ health CDP và chưa connect page. Code từ M2_019 đã connect page. Slice studio control mode thêm đường `ui_control` gõ phím trên page đó.

Spec đã khóa (`docs/design/13_studio-control-mode.md`):

- `ui_control` dùng `pressSequentially` delay 20, không dùng profile WPM.
- JobRunner chỉ tra strategy đã inject theo `control_mode`.
- `executionMode` trên payload bị bỏ qua. Hai mode thật vẫn ghi metadata `vbee_preview_download`. Không có `POST /api/v1/tts`.

### Vì sao chưa sửa manual

Sửa `[manual]` sẽ xóa quyết định cũ trong lúc design 07 vẫn là hợp đồng official/preview chưa làm. Tension này giữ chỗ để người xem quyết định có cập nhật manual ở milestone sau hay không.
