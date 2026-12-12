# 13. Studio control mode

Spec sau phản biện `docs/milestones/F1_000_studio-control-mode-critique.md`. Code Gateway và client tĩnh theo tài liệu này.

`control_mode` và `executionMode` là hai trục khác nhau. Tài liệu design 07 vẫn mô tả cặp preview/official. Slice này không đổi tên `ui_control` thành official download và không thêm `POST /api/v1/tts`.

## Workflow

```mermaid
flowchart TD
  Form["Form queue trên client\nselect control mode"] --> Store["localStorage vf.controlMode\nkhi người dùng đã chọn"]
  Form --> Post["POST /api/queue\ncontent + control_mode"]
  Post --> Row["tts_queue.control_mode\nlưu trên dòng job"]
  Row --> Tick["JobRunner.tick\nstrategies job.control_mode"]
  Tick --> Fake["fake\nFakeVbeeAdapter"]
  Tick --> Inject["request_injection\nVbeePreviewAdapter.synthesize"]
  Tick --> Ui["ui_control\nVbeePreviewAdapter.synthesizeUiControl"]
  Tick --> Bad["mode lạ hoặc không có audio\nstatus failed"]
  Inject --> Page["Một BrowserService\nwithPage có mutex"]
  Ui --> Page
  Fake --> Asset["FileService\nfake asset hoặc file tải về"]
  Inject --> Asset
  Ui --> Asset
```

## Hai trục

| Trục | Giá trị | Ai chọn | Slice này |
| --- | --- | --- | --- |
| `control_mode` | `fake`, `ui_control`, `request_injection` | Người dùng trên client, lưu trên job | Có |
| `executionMode` | `vbee_preview_download`, `vbee_official_download` | Design 07, payload sau này | Không nhận từ client |

Metadata:

- `fake` → `controlMode: fake`, `executionMode: fake`
- `request_injection` và `ui_control` → `executionMode: vbee_preview_download`
- `ui_control` thêm `voiceSource: studio-ui-selection`

`executionMode` hoặc `provider` trong body POST bị bỏ qua: không 400, không ghi cột.

## Quy tắc đã sửa

### Mặc định khi thiếu field

`POST /api/queue` nhận `control_mode` hoặc `controlMode`.

- Có giá trị sau khi trim, và thuộc ba mode trên → lưu đúng giá trị đó. `control_mode` ưu tiên nếu cả hai key đều có chữ.
- Thiếu, null, hoặc chuỗi rỗng: nếu `VBEE_ADAPTER=vbee-preview` thì `request_injection`, còn lại `fake`.
- Giá trị khác, kể cả `vbee_preview_download`, → HTTP 400 `invalid control_mode`.

Dòng SQLite tạo trước khi có cột, sau `ensureColumn`, là `fake`. Không đoán lại thành `request_injection`.

Client:

- Select trên form queue, không trên panel Connection.
- Key `vf.controlMode`.
- Chưa từng chọn và chưa có `/health`: submit không gửi field.
- Đã có health mà chưa chọn: select hiện `request_injection` khi `runtime.vbeeAdapter === vbee-preview`, không thì `fake`, rồi gửi giá trị đó.
- Đổi select: ghi localStorage ngay.
- Job tạo xong: ghi lại `job.control_mode` từ response.

Hint trên form: token Connection là token Gateway; request mode bắt session studio trong page; ui control dùng giọng và tốc độ đang chọn trên studio và từ chối text quá 800 ký tự.

Không có ô API key Vbee. Không có `POST /api/settings`. Token Gateway (`vf.gatewayToken` / `GATEWAY_AUTH_TOKEN`) không được ghi vào `window.__vbeeToken` hay frame INIT.

### `VBEE_ADAPTER` còn làm gì

Không còn chọn đường synthesize. Vẫn chọn:

- nguồn `GET /api/voices` (fake catalog, hoặc catalog studio khi `vbee-preview`)
- nhãn `/health` `vbeeSession` (`fake` hoặc `browser-session`)
- mặc định của field mode bị bỏ trống, như trên

Một `FakeVbeeAdapter` và một `VbeePreviewAdapter` dùng chung một `BrowserService`.

### Router

`gateway/src/application/control-mode-router.js` trả strategy. `JobRunner.tick` gọi `strategies[job.control_mode]`.

JobRunner không import Playwright, helper DOM, `vbee-preview`, hay SQLite.

Mode không có strategy → job `failed`, không `createFakeAsset`.

Chỉ strategy `fake` có `allowFakeAsset`. Mode thật không có `audioUrl` / `localAudioPath` → `failed`. Browser không nối được thì adapter ném lỗi, job `failed`.

Retry không đổi `control_mode` đã lưu. CSV queue có cột `control_mode`.

### `request_injection`

Giữ flow M2_019: `installTokenCapture` → `ensureStudioPage` → `extractSessionToken` → `requestPreviewSynthesis` → redact. Token chỉ sống trong page. Đường này không `pressSequentially`. `ensureStudioPage` không gõ và không xóa editor.

### `ui_control`

Hàm mới trên `vbee-preview.js`. Không gọi token capture hay `requestPreviewSynthesis`.

1. Từ chối nếu content dài hơn 800 ký tự, trước khi lấy page. Lỗi nói rõ hãy dùng `request_injection`.
2. `ensureStudioPage` (reload hoặc vào studio một lần, đóng dialog `reload-prev-session` nếu có). Không gõ trong bước này. Không thêm vòng reload. Không `networkidle`.
3. URL login `auth.vbee.vn/login` → fail.
4. URL chứa `/m/` → fail.
5. Thiếu `#editor-wrapper` hoặc `#editor-wrapper [contenteditable="true"]` → fail.
6. Click editor, Control+A, Delete, `pressSequentially` delay 20.
7. Timeout gõ `min(30000, 20 * length + 5000)`. Hết giờ → lỗi stall.
8. Bật nghe websocket `synthesis/demo` trước khi click preview.
9. Control+A, click `#try-listening`. Nút không bấm được trong 30s → lỗi rõ.
10. Lấy `audio_link` từ frame SYNTHESIS SUCCESS. Frame ghi vào recorder đã redact field dạng token.

Không áp `voice_code` hay `speed` qua DOM.

### Khóa page

`PlaywrightCdpAdapter.withPage` trước slice này không khóa. Mutex nằm ở `BrowserService.withPage`. Service không gọi `connect()` thêm. Adapter vẫn cache `this.browser`.

### SQLite

Không có framework migration. `openDatabase` chạy schema rồi `ensureColumn`. Cột `tts_queue.control_mode TEXT NOT NULL DEFAULT 'fake'`. `createJob` ghi cột này trong INSERT.

## Giới hạn cố ý

- Selector studio có thể đổi. Đó là giới hạn vận hành, không phải lý do bỏ mode.
- `ui_control` không chọn giọng hay tốc độ.
- Delay gõ 20ms không phải profile WPM trong `[manual]` adapter. Tension ghi ở `.context/TENSIONS_OPEN.md`. Không sửa đoạn `[manual]`.
- Chưa xác minh live trên studio thật trong slice này.
