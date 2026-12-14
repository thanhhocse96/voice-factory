# Báo cáo Vbee 5.0 Beta — vị trí nút, cơ chế chọn người đọc, so sánh cơ chế với bản cũ, đề xuất bộ điều khiển

- Ngày quan sát: 14/12/2026, 14:22–14:25 (Asia/Bangkok), phiên đã đăng nhập
- URL phiên bản mới: https://studio.vbee.vn/beta — tiêu đề trang "Vbee AIVoice", logo "VbeeAI" kèm huy hiệu "Beta"
- Viewport lúc quan sát: 1502×903 px. Tọa độ trong báo cáo là tâm gần đúng theo phần trăm chiều rộng/chiều cao viewport (±2%) tại viewport đó.
- Trong lượt này chỉ nghe thử, không tạo audio trong bản mới, không tốn điểm. Không ghi giá trị token/cookie/chữ ký URL hay mã định danh người dùng.

## 1. Vào phiên bản mới

- Trình duyệt đã ở sẵn phiên bản mới khi bắt đầu lượt kiểm tra (lối vào "Vbee 5.0 Beta" đã được dùng): sidebar trái, trình biên tập ở giữa, panel lịch sử bên phải. Trang không bị bật về bản cũ.
- Đường quay lại: nút "Trở về bản cũ" nổi bật ở đầu sidebar trái, khoảng (5%, 16%).
- Cùng tài khoản và dữ liệu: lịch sử hiện cùng 9 mục chuyển đổi như bản cũ, gồm mục thử tạo trước đó trong ngày, và cùng giọng mặc định HN - Ngọc Huyền. Không cần đăng nhập lại.
- Hiển thị điểm khác bản cũ: sidebar bản beta chỉ hiện gói hiện tại (tên gói, số điểm còn của gói, ngày hết hạn), trong khi header bản cũ hiện tổng số dư. Bộ điều khiển không được coi con số ở sidebar beta là tổng số dư.

## 2. Bản đồ giao diện cho bộ điều khiển (màn hình Text-to-Speech, tab "Văn bản")

Điểm neo ổn định: giao diện này có aria-label phong phú và có ngữ nghĩa, đó là điểm neo được khuyến nghị. Chưa xác minh được data-testid/class. Định dạng dưới đây: điều khiển — aria-label/nhãn — tâm gần đúng (x%, y%) — trạng thái/điều kiện.

### Sidebar trái

- "Trở về bản cũ" — (5, 16) — luôn hiện.
- "Trang chủ" — (5, 20).
- "Giọng đọc" mở rộng được — (5, 24); mục con "Thư viện" (6, 28), "Yêu thích" (6, 32), "Giọng của tôi" (7, 35).
- "Dự án" — (5, 39). "Nhân bản giọng" — (7, 43). "Mua gói" — (5, 47).
- Thẻ gói/điểm ở dưới trái — (8, 85). "Tích hợp API" — (6, 94). "Trợ giúp" — (5, 98).

### Thẻ trình biên tập ở giữa

- Tab chế độ nhập ở đầu thẻ: "Văn bản" (23, 21, đang chọn), "Tài liệu" (30, 21), "URL" (36, 21), "Phụ đề" (41, 21).
- Biểu tượng thanh công cụ bên phải các tab: "Tùy chọn biên tập" (61, 21), "Hoàn tác" (64, 21), "Làm lại" (67, 21), "Chỉnh sửa toàn màn hình" (70, 21), "Mở rộng" (73, 21).
- Ô nhập văn bản: textbox aria-label "Nội dung cần chuyển thành giọng đọc", vùng khoảng x 19–75%, y 24–76%, placeholder "Nhập hoặc dán văn bản vào đây…".
- Bộ đếm dưới trái xuất hiện khi có văn bản: dạng "31/100.000 ký tự → 00:00:02 · 31 điểm" khoảng (27, 76) — gồm số ký tự, thời lượng ước tính và chi phí tạo theo điểm. Đây là nơi bộ điều khiển đọc và kiểm chứng chi phí trước khi tạo.
- Hàng chip preset khi trình biên tập trống, y khoảng 83%: "Tường thuật", "Tin tức", "Quảng cáo", "Kể chuyện", "Review phim", "Podcast", "Sách nói", "Thuyết minh".
- Nút phụ chỉ xuất hiện sau khi nhập văn bản (dịch layout — quan trọng với bộ điều khiển): "Ngắt nghỉ" (22, 83), "Nhạc nền" (31, 83), cùng các điều khiển khoảng nghỉ/định dạng ở thanh dưới.

### Thanh điều khiển dưới trình biên tập (y khoảng 88%)

- Nút giọng: aria-label "Giọng đọc: HN - Ngọc Huyền", nhãn hiện "Ngọc Huyền", haspopup=dialog — (24, 88).
- Tốc độ: "Tốc độ đọc", hiện "1x" — (32, 88).
- Khoảng nghỉ: "Chèn khoảng nghỉ 0,5 giây" và "Chọn thời gian nghỉ", hiện "0,5s" — (39, 88), xuất hiện sau khi nhập văn bản.
- "Preset" — (47, 88). "Tùy chọn khác" (mũi tên) — (52, 88). Bật/tắt "Lịch sử" — (61, 88).
- Định dạng: nút "MP3" — (66, 88), xuất hiện sau khi nhập văn bản.
- Tạo audio: aria-label "Tạo audio", nhãn hiện "Tạo" — (71, 88). Vô hiệu màu xám khi trình biên tập trống, bật màu vàng khi có văn bản.

### Nghe thử — nút nổi theo vùng chọn

Không có nút nghe thử cố định. Đó là nút vàng nổi xuất hiện cạnh vùng văn bản được bôi đen, chỉ sau khi chọn văn bản (quan sát ở khoảng (40, 31) với vùng chọn ở đầu trình biên tập; vị trí đi theo vùng chọn). Điều kiện giống bản cũ: bôi đen trước, rồi mới nghe thử. Sau khi nghe thử, đoạn văn bản giữ gạch chân vàng và bấm vào đó phát lại; một trình phát nổi nhỏ (phát/tạm dừng, 0:00/0:02, nút xóa đoạn) xuất hiện gần đó, đồng thời thanh phát toàn chiều rộng ở dưới cũng mở (tiêu đề, giọng, thanh tua 0:00–0:02, nút đóng X ở (97, 95)). Bộ điều khiển phải tìm nút này theo nhãn "Nghe thử", không theo tọa độ.

### Panel lịch sử bên phải (x khoảng 76–98%, y khoảng 18–92%)

- Tiêu đề "Lịch sử · 9 audio" — (80, 21). Đóng: "Đóng lịch sử" — (96, 21).
- Ô tìm kiếm "Tìm kiếm" — (81, 26). Bộ lọc combobox "Tất cả" — (90, 26). Lọc ngày — (95, 26).
- Mỗi dòng: tiêu đề (bấm để đổi tên, aria "Đổi tên <tiêu đề>"), giọng + thời gian tương đối + "N ký tự · N điểm", và các nút biểu tượng aria "Nghe <tiêu đề>" (x khoảng 90%), "Tải xuống" (x khoảng 93%), "Tùy chọn cho <tiêu đề>" (x khoảng 96%). Dòng nhóm theo ngày ("Hôm nay", ngày cũ hơn…) và danh sách cuộn được.

### Góc trên phải và các lớp phủ gây nhiễu

- Nút "Thông báo (Alt+T)" — (95, 9), phím tắt duy nhất lộ trên giao diện. Menu avatar tài khoản — (98, 9).
- Banner quảng cáo chạy ngang trên cùng (y khoảng 3%) và chuỗi tooltip hướng dẫn lần đầu (1/3 → 3/3, nút "Đã hiểu" để tắt) phủ lên trình biên tập — cả hai đều là nguy cơ cho bộ điều khiển, cần xử lý tắt trước khi thao tác.
- Dải dưới trình biên tập: "Biên soạn kịch bản nhiều giọng đọc, tự động lưu." kèm liên kết "Tiếp tục trong Dự án" — cho thấy biên soạn kịch bản nhiều giọng và tự lưu nháp.

## 3. Cơ chế mở lựa chọn người đọc (đã thao tác trực tiếp)

- Mở: bấm nút giọng (aria-label "Giọng đọc: HN - Ngọc Huyền", haspopup=dialog). Nó mở một popover/dialog neo phía trên nút, vùng khoảng x 19–58%, y 13–86% viewport. Không phải trang riêng, không phải modal toàn màn hình; trang phía sau vẫn nhìn thấy.
- Cấu trúc: tab "Khám phá" / "Giọng của tôi" / "Yêu thích" ở trên; ô tìm kiếm aria-label "Tìm giọng đọc theo tên"; nút "Bộ lọc"; chip danh mục (Tất cả, Cao cấp, Tiếng Việt, English, 中文, Kể chuyện, Tin tức, Quảng cáo, Tường thuật, Podcast, Review phim, Sách nói); mục "Giọng đang chọn"; rồi "Tất cả giọng đọc · 2.207 giọng" — danh sách cuộn gồm 2.207 giọng.
- Panel lọc (bấm "Bộ lọc" thay danh sách ngay trong cùng popover; mũi tên quay lại để trở về): nhóm Hiển thị (Tất cả/Miễn phí/Cao cấp), Loại (Standard/Vbee 5.0), Ngôn ngữ (Tiếng Việt/English/中文/Español/日本語/한국어), Vùng miền (Miền Bắc/Miền Trung/Miền Nam), Giới tính (Nam/Nữ), Độ tuổi (Trẻ em/Thanh niên/Trung niên/Người lớn tuổi), với nút "Xóa tất cả" và "Áp dụng".
- Mỗi dòng giọng: avatar kèm nút phát mẫu aria-label "Nghe thử <tên giọng>", tên giọng, nhãn hạng/chi phí (ví dụ "Cao cấp", "Vbee 5.0", hoặc phụ phí theo ký tự như "1 điểm/ký tự", "3 điểm/ký tự" ở một số giọng — chọn giọng có thể làm thay đổi chi phí tạo), thẻ danh mục, tim yêu thích aria-label "Thêm <giọng> vào yêu thích", và nút "Sử dụng" bên phải. Nhãn "Sử dụng" lặp lại ở mọi dòng, nên bộ điều khiển phải giới hạn phạm vi vào dòng chứa đúng tên giọng đích.
- Chọn: bấm "Sử dụng" đóng popover ngay và cập nhật nhãn/aria-label của nút giọng. Đã thao tác: HN - Ngọc Huyền → chọn HN - Minh Quân (nút thành "Giọng đọc: HN - Minh Quân") → mở lại và chọn lại HN - Ngọc Huyền, khôi phục trạng thái ban đầu.
- Đóng không chọn: phím Escape đóng popover và không thay đổi gì (đã xác minh). Không thấy nút đóng X rõ ràng trong popover; bấm ra ngoài để đóng chưa được thử.
- Nghe mẫu giọng: mỗi dòng có nút "Nghe thử <giọng>", nhưng giao diện không nói mẫu là miễn phí nên lượt này không bấm; cơ chế phát mẫu và chi phí trong bộ chọn giọng chưa xác minh.

## 4. Thử nghe thử trong bản mới (quan sát trực tiếp)

- Nhập "Xin chào, đây là đoạn nghe thử." (31 ký tự): bộ đếm hiện "31/100.000 ký tự → 00:00:02 · 31 điểm", nút tạo bật, tooltip hướng dẫn "Bôi đen đoạn văn bản bạn muốn nghe" xuất hiện.
- Chọn toàn bộ văn bản (Ctrl+A): nút vàng nổi "Nghe thử" xuất hiện cạnh vùng chọn. Bấm một lần: trạng thái nổi chuyển "Đang tạo bản nghe thử…", rồi điều khiển tạm dừng nổi 0:00/0:02 và thanh phát dưới xuất hiện, phát đoạn khoảng 2 giây; đoạn văn bản giữ gạch chân vàng để phát lại.
- Điểm trước/sau: con số gói ở sidebar không đổi; số mục lịch sử không đổi (9 audio); không hộp xác nhận/chi phí. Nghe thử miễn phí ở bản này như bản cũ. Thành công được chứng minh bằng thời lượng/tiến trình trình phát.
- Không bấm "Tạo audio"/"Tạo" trong bản mới ở lượt này để tránh tốn điểm.

## 5. So sánh cơ chế bản cũ và bản mới

Ký hiệu bằng chứng: [O] quan sát trực tiếp trên giao diện beta; [C] từ mã client công khai; [U] chưa xác định được trong môi trường này (không có panel Network/view-source; tên bundle của beta không tìm được — `/beta/asset-manifest.json` và `/beta/manifest.json` đều trả vỏ SPA, tài nguyên tĩnh của beta nằm dưới `/beta/`, ví dụ `/beta/logo-vbeeai.svg`, cho thấy một ứng dụng frontend riêng phục vụ tại path đó chứ không phải route của bundle CRA cũ; bundle cũ chứa logic chuyển hướng V5 đưa người dùng có cờ v5 sang bản mới).

- Cùng tài khoản, lịch sử, giọng, mô hình chi phí theo ký tự, nghe thử miễn phí bằng bôi đen, đoạn nghe thử khoảng 2 giây cho cùng câu, mặc định mp3: [O] cùng hành vi/dữ liệu như bản cũ.
- Đường truyền nghe thử (bản cũ: `wss://vbee.vn/api/v1/synthesis/demo`, JSON INIT/SYNTHESIS/GET_REMAINING_PREVIEW, file im lặng `silence.mp3` mở khóa autoplay, URL ký tạm qua `getPresignedAudioUrl`): [U] ở mức mã cho beta — không tra được bundle tại đây; hành vi giao diện (trạng thái đang tạo → trình phát dùng URL, miễn phí, không tạo mục danh sách) nhất quán với cùng cơ chế nhưng không chứng minh endpoint giống hệt. Hằng số analytics của bundle cũ (`Studio_Preview_TTS`, `Studio_Convert_TTS`) tồn tại trong codebase dùng chung [C], nhưng tên sự kiện thật của beta chưa xác minh.
- Endpoint tạo/danh sách/phát/tải (bản cũ: `POST /api/v1/synthesis`; `GET /api/v1/requests`; `GET /api/v1/requests/{id}/audio`; `GET /api/v1/requests/{id}/audio-download-url`): [U] ở mức mã beta; [O] danh sách lịch sử hiện đúng các bản ghi đã tạo qua bản cũ, chứng minh backend/kho yêu cầu dùng chung. Tạo audio trong beta chưa thao tác (tốn điểm), nên endpoint/payload của nó chưa xác minh.
- Xác thực/JWT (bản cũ: cookie `KC_ACCESS_TOKEN`/`KC_REFRESH_TOKEN`/`KC_ID_TOKEN` đọc được bằng JS trên domain Vbee dùng chung, refresh `POST /api/v1/auths/refresh-token`): [O] beta cùng origin đã đăng nhập sẵn cùng tài khoản và dữ liệu, nhất quán với việc dùng lại cookie phạm vi domain đó; [U] tên cookie/endpoint refresh trong mã beta chưa xác minh trực tiếp.
- Khác biệt [O]: layout hoàn toàn mới (sidebar + trình biên tập giữa + lịch sử phải, so với thanh công cụ trên + danh sách dưới của bản cũ); nút nghe thử nổi neo theo vùng chọn thay vì nút cố định dưới trái; bộ chọn giọng dạng popover neo với 2.207 giọng, tab/tìm kiếm/lọc và phụ phí theo giọng, so với bộ chọn đơn giản hơn của bản cũ; hiển thị điểm chỉ theo gói thay vì tổng số dư; dải kịch bản nhiều giọng/tự lưu; tooltip hướng dẫn; dòng lịch sử có đổi tên/tùy chọn và nhóm theo ngày; điều khiển định dạng/khoảng nghỉ chỉ xuất hiện sau khi nhập văn bản.

Kết luận thận trọng: bản mới là frontend riêng tại `/beta` nhưng dùng chung tài khoản, dữ liệu, lịch sử và mô hình chi phí với bản cũ, và hành vi nghe thử quan sát được nhất quán với cùng cơ chế. Chưa chứng minh được ở mức endpoint rằng WebSocket nghe thử, API tạo audio và cookie JWT của beta giống hệt bản cũ; muốn chốt cần capture Network/HAR trên máy người dùng hoặc tra được bundle của beta.

## 6. Đề xuất bộ điều khiển cho bản mới

Chiến lược neo: ưu tiên aria-label (phong phú và có ngữ nghĩa ở bản này), giới hạn phạm vi theo container/văn bản dòng; chỉ dùng tọa độ tương đối làm dự phòng và suy lại theo từng viewport. Chưa xác nhận được data-testid.

Chuỗi bước:

1. Mở https://studio.vbee.vn/beta; chờ textbox "Nội dung cần chuyển thành giọng đọc" và nút giọng khớp mẫu /Giọng đọc: .+/; nếu bị chuyển tới `auth.vbee.vn/login`, dừng để đăng nhập thủ công (không tự động hóa thông tin đăng nhập). Tắt tooltip hướng dẫn ("Đã hiểu") và mọi banner/hộp khôi phục nháp nếu có; xác minh huy hiệu "Beta"/nút "Trở về bản cũ" để chắc chắn đang ở bản mới.
2. Xóa trình biên tập, nhập/dán văn bản; chờ bộ đếm khớp mẫu /N\/100\.000 ký tự/ và nút "Tạo audio" bật; đọc thời lượng ước tính và chi phí điểm từ bộ đếm, kiểm chứng chi phí trước khi đi tiếp.
3. Chọn giọng: bấm nút /Giọng đọc: .+/ (haspopup=dialog); chờ ô tìm kiếm "Tìm giọng đọc theo tên"; gõ tên giọng; trong dòng chứa đúng tên giọng, bấm "Sử dụng"; chờ popover đóng và aria-label nút giọng bằng "Giọng đọc: <giọng đích>". Escape đóng mà không thay đổi nếu cần hủy. Cẩn thận nhãn phụ phí theo ký tự ở một số giọng — đọc lại bộ đếm chi phí sau khi đổi giọng.
4. Cài đặt tùy chọn: tốc độ qua "Tốc độ đọc", định dạng qua nút "MP3", khoảng nghỉ qua "Chọn thời gian nghỉ" — tất cả ở thanh dưới (y khoảng 88%); lưu ý điều khiển khoảng nghỉ/định dạng chỉ tồn tại sau khi nhập văn bản.
5. Nghe thử: chọn văn bản đích trong trình biên tập (Ctrl+A hoặc chọn bằng chương trình); chờ nút nổi "Nghe thử" gần vùng chọn (vị trí thay đổi — tìm theo nhãn, không theo tọa độ); bấm; chờ qua trạng thái "Đang tạo bản nghe thử…" tới khi thanh phát dưới hiện thời lượng lớn hơn 0 và tiến trình chạy; kiểm chứng điểm/lịch sử không đổi.
6. Tạo audio (chỉ khi người dùng cho phép rõ ràng và đã kiểm tra chi phí): bấm "Tạo audio"; chờ trạng thái xử lý kết thúc và dòng lịch sử mới trên cùng khớp tiêu đề với "Vừa xong"/thời gian hiện tại; kiểm chứng điểm giảm đúng lượng kỳ vọng (lưu ý sidebar chỉ hiện điểm của gói — đối chiếu với chi phí ở bộ đếm, không phải tổng số dư).
7. Tải xuống: trong dòng lịch sử mới, bấm "Tải xuống" giới hạn trong dòng đó; chờ tải xuống của trình duyệt hoàn thành; kiểm tra đuôi file/dung lượng. Kiểm tra phát lại bằng nút dòng "Nghe <tiêu đề>".

Rủi ro: layout dịch khi nhập văn bản (thêm hàng công cụ) và theo kích thước viewport (panel lịch sử có thể thu gọn; dùng nút bật/tắt "Lịch sử"); vị trí nút nghe thử nổi đi theo vùng chọn; tooltip hướng dẫn và banner quảng cáo phủ lên; tự lưu/kịch bản nhiều giọng có thể thay đổi cấu trúc văn bản; hộp thoại khôi phục nháp; captcha (Turnstile/reCAPTCHA) có thể chặn tổng hợp; hạn mức nghe thử miễn phí có thể cạn; phụ phí giọng làm thay đổi chi phí; phiên/JWT hết hạn giữa chừng (refresh tự động trong mã cũ, chưa xác minh ở beta); nhãn giao diện tiếng Việt có thể đổi giữa các vòng beta — neo theo aria-label cộng văn bản hiển thị, và xác minh lại tọa độ tại viewport đích trước khi dựa vào chúng.

## 7. API chính thức — đường chính của bộ điều khiển

Người dùng xác nhận có API chính thức. Kiểm tra mục "Tích hợp API" trong sidebar beta ngày 14/12/2026: trang quản lý ứng dụng tại `https://studio.vbee.vn/beta/apps`, có nút "API Docs" và "Tạo ứng dụng", bảng ứng dụng gồm ID ứng dụng, tên, trạng thái, hạn sử dụng. Có một ứng dụng đang hoạt động, hạn vĩnh viễn (giá trị ID không ghi vào báo cáo). Tài liệu tại https://vbee.vn/api-docs gồm: tạo ứng dụng App ID và Token; Text to Speech (Batch API, Callback API, Get request, Realtime API); Speech to Text; Voices (Get list voices); MCP server; Legacy API. Không tạo/thu hồi ứng dụng hay key, không gọi API tốn điểm trong lượt kiểm tra này.

Xác thực và base URL:

- Base API TTS chính thức: `https://api.vbee.vn/v1`.
- Header: `Authorization: Bearer <token ứng dụng>` và `App-Id: <app id>`, `Content-Type: application/json`. Chỉ ghi tên header, không ghi giá trị.
- Thông tin xác thực theo từng ứng dụng, tạo trong Studio với hạn 7/30/60/90 ngày, vĩnh viễn hoặc ngày tùy chọn; hết hạn thì token mất hiệu lực và phải tạo ứng dụng mới.
- Endpoint danh sách giọng dùng base khác: `https://vbee.vn/api/public/v1/voices`.

Endpoint chính thức:

- Tạo batch bất đồng bộ: `POST https://api.vbee.vn/v1/tts`, body gồm `text` (bắt buộc, tối đa 100.000 ký tự), `mode: "async"` (bắt buộc), `webhookUrl` (bắt buộc ở chế độ async, URL HTTPS), `voiceCode` (bắt buộc), tùy chọn `outputFormat` (mp3 mặc định hoặc wav), `bitrate` (mặc định 128; 8/16/24/32/48/64/128 kbps), `speed` (mặc định 1.0; 0.25–1.9), `sampleRate` (8000/16000/22050/24000/32000/44100/48000 Hz), `emphasisIntensity` (0–1, giọng Vbee 5.0), `clientPause`. Response dạng `{ result: { requestId, status: "PROCESSING" } }`; lỗi tài liệu ghi 401 UNAUTHORIZED, 400 BAD_REQUEST, 500 INTERNAL_ERROR.
- Callback webhook: Vbee POST JSON tới `webhookUrl` khi tổng hợp xong, trường gồm `requestId`, `status: "COMPLETED"`, `voiceCode`, `characters`, `outputFormat`, `bitrate`, `speed`, `sampleRate`, `audioLink`, và trường lỗi khi thất bại.
- Lấy trạng thái: `GET https://api.vbee.vn/v1/tts/requests/{requestId}` cùng header xác thực; response gồm `requestId`, `status`, khi hoàn thành có `audioLink` cùng metadata tổng hợp. Polling là phương án thay thế/bổ sung webhook.
- Realtime đồng bộ: `POST https://api.vbee.vn/v1/tts` với `mode: "sync"`, văn bản tối đa 300 ký tự, chỉ một tập giọng giới hạn hỗ trợ (tài liệu liệt kê gồm HN - Ngọc Huyền, SG - Tường Vy, Mai Phương, Lan Trinh), `outputFormat` mp3/wav/pcm, response là luồng byte audio, thời gian tới byte đầu khoảng 500 ms–1 giây theo tài liệu. Lỗi gồm 429 khi vượt giới hạn yêu cầu đồng thời và lỗi trừ điểm khi số dư không đủ. Đây là tương đương chính thức của nhu cầu nghe thử đoạn ngắn, nhưng là lần gọi tốn điểm, không phải nghe thử miễn phí.
- Danh sách giọng: `GET https://vbee.vn/api/public/v1/voices`, tham số tài liệu ghi `voice_ownership`, `code`, `language_code`, `gender`, `limit`, `cursor` (ví dụ trong tài liệu cũng xuất hiện biến thể camelCase — cần thử khi gọi thật), phân trang bằng cursor. Response dạng `{ result: { pagination, voices: [{ code, name, gender, language_code, demo, credit_factor, ... }] } }`; `demo` là URL audio mẫu (ví dụ trỏ host S3 `vbee.s3.ap-southeast-1.amazonaws.com`, path `/audios/demo/...`); `credit_factor` là hệ số chi phí theo giọng, tương đương phụ phí theo ký tự thấy trong bộ chọn giọng beta.
- Endpoint số dư/điểm: không tìm thấy trong các mục tài liệu đã đọc; số dư có vẻ phải kiểm tra trong giao diện Studio hoặc báo cáo tổng quan của ứng dụng.

Giới hạn, chi phí, lưu trữ theo tài liệu:

- Văn bản: 100.000 ký tự (batch), 300 ký tự (realtime).
- Giới hạn tần suất: tài liệu đã đọc không nêu số yêu cầu/giây; realtime ghi 429 khi vượt giới hạn đồng thời. Bộ điều khiển cần backoff khi 429 và giới hạn đồng thời thận trọng.
- Chi phí: điểm theo ký tự nhân `credit_factor` của giọng; không có tầng nghe thử miễn phí trong API.
- **Liên kết audio chỉ có hiệu lực 3 phút** sau khi hoàn thành (batch/callback/get-request) — phải tải ngay và lưu phía bộ điều khiển. Khác với lịch sử giao diện Studio giữ khoảng 3 ngày.
- Đầu ra: mp3/wav cho batch, mp3/wav/pcm cho realtime, bitrate tới 128 kbps, tần số lấy mẫu tới 48 kHz.

Khác biệt với API nội bộ Studio đã tìm trước đó: API chính thức có host riêng `api.vbee.vn/v1`, thông tin xác thực theo ứng dụng, hợp đồng có tài liệu, webhook + polling, liên kết audio 3 phút, chế độ realtime đồng bộ và endpoint giọng công khai với `credit_factor`. API nội bộ gắn với phiên trình duyệt, JWT cookie `KC_*` và captcha, không có tài liệu. Cùng tài khoản/điểm và danh mục giọng, nên bộ điều khiển API-first thay thế tự động hóa giao diện cho tổng hợp, trạng thái, tải file và danh sách giọng; giao diện Studio chỉ còn cần cho quản lý ứng dụng/token, kiểm tra số dư và mua gói.

Luồng bộ điều khiển đề xuất: lưu App-Id và token trong kho bí mật của bộ điều khiển (không vào mã/log), dùng lại ứng dụng vĩnh viễn đang hoạt động, lấy token thủ công từ trang chi tiết ứng dụng. Các bước: lấy danh sách giọng và đệm lại (ánh xạ tên → code, ghi `credit_factor`); ước tính chi phí ký tự × `credit_factor` và kiểm chứng với hạn mức ngân sách trước khi gọi; chọn realtime sync cho văn bản ≤300 ký tự cần audio ngay, batch async cho phần còn lại; batch kèm `webhookUrl` nếu có endpoint HTTPS công khai, nếu không poll `GET /v1/tts/requests/{requestId}` với backoff; khi COMPLETED tải `audioLink` trong 3 phút và lưu bền phía bộ điều khiển; xử lý 401, 400, 429 và lỗi trừ điểm (dừng và cảnh báo, kiểm tra số dư trong Studio). Cần xác minh ở lần gọi thật đầu tiên: tên trường payload webhook chính xác, cách viết tham số danh sách giọng, dạng bao lỗi, dung sai chu kỳ polling, và yêu cầu batch có xuất hiện trong lịch sử Studio hay không.

Khung controller tại `vbee-playwright-controller/` đã cập nhật theo hợp đồng này: client API chính thức với endpoint thật, token/App-Id đọc từ biến môi trường `VBEE_API_TOKEN`/`VBEE_APP_ID`, lệnh `api-check`, `api-voices` và `api-create` (bắt buộc `--yes-spend`), tải `audioLink` ngay sau khi hoàn thành; Playwright giữ vai trò phụ cho đăng nhập, chọn giọng và nghe thử miễn phí qua giao diện.
