# F1_001 — Studio control mode

Slice ngoài checklist M2. Spec: `docs/design/13_studio-control-mode.md`. Phản biện: `docs/milestones/F1_000_studio-control-mode-critique.md`.

## Workflow

```mermaid
flowchart TD
  Select["Select trên form queue\nvf.controlMode"] --> Post["POST /api/queue"]
  Post --> Row["tts_queue.control_mode"]
  Row --> Router["control-mode-router\nstrategies"]
  Router --> Fake["fake"]
  Router --> Inject["request_injection\nM2_019 trong page"]
  Router --> Ui["ui_control\ngõ text, bấm preview"]
  Inject --> Browser["Một BrowserService\nmutex withPage"]
  Ui --> Browser
```

## Đã làm

Người dùng chọn một trong ba mode trên form queue. Client lưu `vf.controlMode` và gửi `control_mode`. Gateway ghi mode lên dòng job. Runner không cần client còn mở.

Hai trục không trộn:

- `control_mode`: `fake`, `ui_control`, `request_injection`
- `executionMode`: hai mode thật vẫn ghi metadata `vbee_preview_download`. Body có `executionMode` hoặc `provider` thì bỏ qua.

Thiếu hoặc rỗng trên request mới: `VBEE_ADAPTER=vbee-preview` thành `request_injection`, còn lại `fake`. Dòng DB cũ sau `ensureColumn` là `fake`.

`VBEE_ADAPTER` không còn chọn đường synthesize. Nó vẫn chọn catalog `GET /api/voices`, nhãn `/health` `vbeeSession`, và mặc định khi field bị bỏ trống.

JobRunner chỉ gọi `strategies[job.control_mode]`. Mode lạ, hoặc mode thật không có audio, thành `failed`. Không tạo asset fake. Browser lỗi thì adapter ném lỗi, job `failed`.

`request_injection` giữ flow M2_019. Token session nằm trong page. Không gõ phím.

`ui_control` gõ vào `#editor-wrapper [contenteditable="true"]` rồi bấm `#try-listening`. Không gọi bắt token và không gọi `requestPreviewSynthesis`. Không áp `voice_code` hay `speed` qua DOM. Text trên 800 ký tự bị từ chối, message bảo dùng `request_injection`.

## File

- `gateway/src/application/control-mode-router.js` — map ba mode
- `gateway/src/application/job-runner.js` — tick theo strategy
- `gateway/src/server.js` — một fake adapter, một preview adapter, một BrowserService
- `gateway/src/application/queue-service.js` — nhận và lưu mode
- `gateway/src/infrastructure/db/sqlite.js` — cột + `ensureColumn`
- `gateway/src/infrastructure/csv.js` — cột CSV
- `gateway/src/vbee/adapters/vbee-preview.js` — `synthesizeUiControl`
- `gateway/src/vbee/adapters/fake-vbee.js` — metadata `controlMode: fake`
- `gateway/src/infrastructure/browser/browser-service.js` — mutex `withPage`
- `gateway/src/config.js` — ghi chú `VBEE_ADAPTER`
- `public/index.html`, `public/app.js`, `public/styles.css` — select, hint, cột Mode
- Test đi kèm các file trên, cộng `routes.test.js`

`gateway/src/api/routes.js` không thêm route. `POST /api/queue` gọi `createJob` như cũ. `POST /api/settings` vẫn 404.

## Cách kiểm tra

```bash
cd /mnt/d/Github/ZeroClaw-Vbee-Automate
source ~/.nvm/nvm.sh
nvm use 24
npm run test:m2
```

Kết quả slice này: 102/102 pass. Chi tiết ở `F1_001_studio-control-mode-test-report.md`.

Chưa chạy studio thật. Chưa mở UI trên browser vì không có dev server sẵn, và slice này không tự bật server.

## Giới hạn

- Selector `#editor-wrapper`, `#try-listening`, `data-id="reload-prev-session"` có thể đổi.
- URL chứa `/m/` hoặc thiếu editor desktop thì `ui_control` fail.
- `ui_control` dùng giọng và tốc độ đang chọn trên studio.
- Delay gõ 20ms, không phải profile WPM trong manual adapter. Tension: `.context/TENSIONS_OPEN.md` mục T-001.
- Timeout websocket 30s của `ui_control` không bị unit test chờ hết 30 giây. Test thành công giả lập frame ngay sau click.
- Chưa xác minh live trên studio đã đăng nhập.
