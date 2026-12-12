# F1_001 — Test report studio control mode

## Lệnh

WSL Debian, Node v24.16.0:

```bash
cd /mnt/d/Github/ZeroClaw-Vbee-Automate
source ~/.nvm/nvm.sh
nvm use 24
node --test gateway/src/application/queue-service.test.js
npm run test:m2
node --check public/app.js
node --check gateway/src/server.js
node --check gateway/src/vbee/adapters/vbee-preview.js
node --check gateway/src/application/job-runner.js
node --check gateway/src/application/control-mode-router.js
node --check gateway/src/application/queue-service.js
```

## Kết quả

- `queue-service.test.js`: 7/7 pass
- `npm run test:m2`: 102/102 pass, fail 0, khoảng 409ms
- `node --check` các file trên: exit 0

Lần `test:m2` đầu fail 1 test: fixture DB cũ thiếu cột `status`, nên `CREATE INDEX` trong `openDatabase` gãy trước `ensureColumn`. Fixture được sửa thành schema thật trước khi có `control_mode`. Lần chạy sau pass.

Log `[worker] job failed` trong output là các case cố ý (browser đóng, mode thật không có audio, mode lạ, disk full). Test assert job `failed` và không tạo asset fake.

## Case đã phủ

- Thiếu hoặc rỗng `control_mode` theo default của service. Default `vbee-preview` là `request_injection`, còn lại `fake`.
- `controlMode` camelCase, `ui_control`, và `vbee_preview_download` → HTTP 400.
- `executionMode` và `provider` không được lưu.
- Retry giữ mode. CSV có `control_mode`.
- DB cũ nhận cột và dòng cũ thành `fake`.
- Không có `POST /api/settings`.
- `GET /api/voices` vẫn 200 với catalog fake và khi không gắn adapter.
- JobRunner: fake không có audio thì tạo fake asset. Mode thật không có audio, mode lạ, hoặc synthesize ném lỗi thì `failed` và không tạo fake asset.
- JobRunner source không import Playwright, SQLite, hay `vbee-preview`.
- `request_injection` không `pressSequentially`. `ensureStudioPage` không gõ.
- `ui_control` gõ delay 20, timeout theo độ dài, không `addInitScript` / `evaluate`, bật websocket trước click, redact token khỏi kết quả.
- Trần 800 ký tự không mở page. Stall gõ, nút preview không bấm được, URL `/m/`, thiếu `#editor-wrapper`, redirect login: đều fail.
- `BrowserService.withPage` xếp hàng hai caller và không tự `connect()`.

## Chưa chạy

- Không có dev server sẵn. Không tự bật server. Select trên UI chưa được bấm trên browser để xem request `control_mode`.
- Không có session studio live. `ui_control` và `request_injection` chưa được xác minh trên `studio.vbee.vn`.
- Timeout 30s chờ frame SYNTHESIS của `ui_control` không được chờ thật trong unit test.
- Không chạy `python3 ../context-mapping/cli.py check-consistency`.

## Rủi ro còn lại

- Selector studio và layout mobile vẫn có thể làm `ui_control` fail trên cửa sổ thật.
- Giọng và tốc độ của job không được áp trong `ui_control`.
- Hai request `withPage` (job và `GET /api/voices`) được xếp hàng, nhưng chưa đo trên CDP thật.
- Dòng pending tạo trước khi có cột sẽ chạy `fake` dù process đang `VBEE_ADAPTER=vbee-preview`. Request mới thiếu field thì không bị vậy.
