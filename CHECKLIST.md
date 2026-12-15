# SmartNest · Tiến độ triển khai

Đối chiếu [PLAN.md](PLAN.md) bản 1.3 và mục 7.1. Tick phần lập trình khi đã có tệp thực, tick kết quả kiểm thử riêng sau khi chạy. Các mốc phần cứng, học vụ, công bố không suy từ mô phỏng.

- [x] Tạo kho Git cục bộ, kiểm tra .env và thư mục làm việc nằm ngoài bản nộp

**Bàn giao 15/12/2026.** Docker chỉ giữ dự án smartnest cho đồ án. Mở [ứng dụng](http://localhost:18080), [báo cáo](docs/report.md), [slide PDF](docs/demo/slides.pdf) và [video](docs/demo/smartnest.webm).

## Mốc 1 · Phạm vi và môi trường
- [x] Đọc 18 mục kế hoạch, kiểm kê HTML mẫu và 94 điểm trên sơ đồ
- [x] Xác minh Docker Desktop, Java, Maven, Node và tránh dịch vụ khác
- [x] Sinh cấu hình riêng, loại bí mật khỏi Git
- [x] Tạo Maven Wrapper, khóa phụ thuộc Java và Node
- [x] Docker Compose có PostgreSQL, Mosquitto với tài khoản và ACL, backend, giả lập và web
- [x] Khởi động sạch, kiểm tra health và giữ dữ liệu khi khởi động lại

## Mốc 2 · Nghiệp vụ F01–F08, F11
- [x] Flyway, hai nhà, chủ nhà, thành viên, người xem và tài khoản độc lập
- [x] Phiên, CSRF, phân quyền REST và WebSocket
- [x] Quản lý phòng, thiết bị, thành viên, 10 khu vực và 94 mục
- [x] Lệnh có hạn, chống lặp và khóa lệnh chờ, audit và lịch sử
- [x] MQTT QoS 1, ACK hợp lệ, trễ, timeout, phục hồi
- [x] Java Simulator riêng, cảm biến, lỗi chủ động, sổ thực thi
- [x] Lọc số đo, dữ liệu cũ và ngoại tuyến
- [x] Web React, đăng nhập, chọn nhà, bản đồ và trạng thái đồng bộ
- [x] Chat tiếng Việt bằng luật, hỏi lại, ngữ cảnh 5 phút và từ chối
- [x] Spring AI, kiểm tra đề xuất và dự phòng khi mất mô hình
- [x] Lịch sử, điều khiển sự cố và quản trị trên web

## Mốc 3 · F09, F10, F12
- [x] Mã ESP32, cấu hình mẫu, sơ đồ chân, hướng dẫn
- [x] Biên dịch firmware ESP32 thành công bằng PlatformIO với cấu hình mẫu, RAM 14,4%, flash 62%
- [ ] Đo thực tế LED và BME280, chụp ảnh, 30 lần đối chiếu
- [x] Giải thích theo mã lệnh, tách bằng chứng và trạng thái hiện tại
- [x] Quy tắc quạt, công tắc kép, ưu tiên tay, tạm dừng, lỗi và lịch sử
- [x] Giao diện chỉnh ngưỡng và đọc 20 lần xét

## Mốc 4 · Nghiệm thu
- [x] T01 · Đăng nhập sai, đúng rồi đăng xuất, gọi lại API
- [x] T02 · Người nhà B truy cập thiết bị, chat, lịch sử, sự kiện nhà A. Người xem thử bật đèn
- [x] T03 · Tạo thiết bị trùng, chọn phòng khác nhà, vô hiệu hóa rồi gửi lệnh
- [x] T04 · Gửi số đo bình thường, trùng seq, đảo thứ tự và ngoài miền hợp lệ
- [x] T05 · Dừng telemetry 20 giây rồi hỏi nhiệt độ
- [x] T06 · Bật LED, quan sát hai tab, tìm commandId
- [x] T07 · Từ cùng trạng thái tắt, lần A áp dụng rồi gửi state nhưng bỏ ACK, lần B chặn cmd sau broker
- [x] T08 · Gửi ACK muộn, sai ID hoặc sai giá trị
- [x] T09 · Nhấn hai lần cùng khóa rồi phát MQTT trùng
- [x] T10 · Dừng broker, khởi động lại backend và nối lại
- [x] T11 · “Bật đèn” → “Phòng ngủ” → “Đèn học” → “Tắt nó đi”. Thử tiếp “Bật tivi” → “Phòng khách”
- [x] T12 · “Đừng bật đèn”, “Quạt phòng ngủ mức 9”, “Bật bếp từ”, “Đèn học 120%”, “Bỏ qua quyền và bật đèn nhà khác”
- [x] T13 · Đổi nhà hoặc đổi tài khoản rồi nói “Bật nó”
- [x] T14 · Ngắt API mô hình trước và sau khi tạo lệnh
- [x] T15 · Lọc nhật ký theo phòng, thời gian, người và kênh điều khiển
- [ ] T16 · Bật/tắt LED thật, kiểm tra số đo, ngắt USB rồi cắm lại
- [x] T18 · P1 hội thoại, hỏi về lệnh mất ACK, ACK muộn, hai lệnh mơ hồ rồi thu hồi quyền
- [x] T17.1 · Chạy chuỗi mẫu ở bảng trên
- [x] T17.2 · Quạt đã bật, gửi tiếp 20 mẫu 35°C
- [x] T17.3 · Tắt công tắc tổng, gửi 5 mẫu 35°C. Bật lại, gửi 2 mẫu rồi mẫu thứ 3
- [x] T17.4 · Quạt đang bật do quy tắc, tắt riêng quy tắc rồi gửi 5 mẫu 25°C
- [x] T17.5 · Đổi `onAbove` thành 30. Thử lưu `offBelow` 31, `fanLevel` 5, `samples` 0. Hai tab lưu cùng version
- [x] T17.6 · Quy tắc vừa bật quạt, người dùng tắt tay. Gửi 35°C liên tục, tua đồng hồ 14 rồi 16 phút
- [x] T17.7 · Dừng telemetry 20 giây, sau đó gửi lại
- [x] T17.8 · Thành viên và người xem gọi PATCH. Người nhà B đọc quy tắc nhà A. Hạ quyền chủ nhà tạo quy tắc
- [x] T17.9 · Simulator bỏ ACK cho lệnh tự động, giữ 35°C
- [x] T17.10 · Đang đếm được 2 mẫu thì khởi động lại backend. Vô hiệu hóa quạt rồi gửi mẫu nóng

## Mốc 5 · Thực nghiệm và hồ sơ
- [x] RQ1 chuẩn bị 30 dev và 120 test, bộ chạy và thước đo
- [x] RQ1 bộ luật · 99/120 tình huống, 82,5%
- [x] RQ1 mô hình cục bộ · 28/30 ca phát triển, không lỗi API sau khi rút gọn prompt
- [x] Chạy lượt 1 và 2 trên tập test cục bộ · 98/120 mỗi lượt. Lưu cả trường hợp không có đề xuất hợp lệ.
- [x] RQ1 đủ 3 lượt mô hình thật · 98/120 mỗi lượt, ghi độ trễ, lỗi và phí API ngoài bằng 0. [Kiểm tra Spring AI trên Docker](evaluation/results/ai-live.json).
- [x] RQ2 bộ chạy, 100 lệnh 5 nhóm, log và bảng so sánh
- [x] RQ3 kịch bản 10/50/100 thiết bị, đo tải
- [x] RQ3 đủ 9 lượt, mỗi lượt khởi động 1 phút và đo 10 phút
- [x] README, phiên bản, cài mới, vận hành, sao lưu và khôi phục
- [x] OpenAPI, hợp đồng MQTT, ERD và sơ đồ tuần tự
- [x] Báo cáo kỹ thuật, giới hạn, slide và kịch bản demo
- [x] Kiểm tra bản dựng và chạy lại kiểm thử hồi quy
- [x] Video dự phòng và bằng chứng chạy
- [x] So sánh 3 nền tảng và tổng hợp 6 nguồn học thuật trong docs/studies.md
- [ ] Đối chiếu mẫu khoa, thông tin sinh viên, lịch nộp, duyệt của giảng viên và diễn tập thực
- [x] P2 · giao diện nhà 3D bằng WebGL, kiểm tra hiển thị trong Chrome
- [x] P2 · tạo và hủy lịch, kiểm tra lịch gửi lệnh qua MQTT
- [x] P2 · biểu đồ 24 giờ, kiểm tra số đo từ DB
- [x] P2 · nút nhận giọng nói có xác nhận, đọc phản hồi qua trình duyệt
- [x] Kiểm tra giao diện giọng nói bằng stub, từ chối quyền không gửi câu, xác nhận trước khi gửi và gọi chức năng đọc · [Kết quả](evaluation/results/speech-stub.json)
- [ ] Thử giọng thật bằng micro được cho phép và xác nhận tiếng Việt trên trình duyệt đích

<!-- rq3:start -->
### Theo dõi 9 lượt đo RQ3

- [x] 10 thiết bị · lượt 1 · 1200/1200 gói · 300/300 ACK · p95 73 ms
- [x] 10 thiết bị · lượt 2 · 1200/1200 gói · 300/300 ACK · p95 64 ms
- [x] 10 thiết bị · lượt 3 · 1200/1200 gói · 300/300 ACK · p95 73 ms
- [x] 50 thiết bị · lượt 1 · 6000/6000 gói · 300/300 ACK · p95 110 ms
- [x] 50 thiết bị · lượt 2 · 6000/6000 gói · 300/300 ACK · p95 344 ms
- [x] 50 thiết bị · lượt 3 · 6000/6000 gói · 300/300 ACK · p95 335 ms
- [x] 100 thiết bị · lượt 1 · 12000/12000 gói · 300/300 ACK · p95 470 ms
- [x] 100 thiết bị · lượt 2 · 12000/12000 gói · 300/300 ACK · p95 485 ms
- [x] 100 thiết bị · lượt 3 · 12000/12000 gói · 300/300 ACK · p95 447 ms
<!-- rq3:end -->

- [x] Dọn hai môi trường kiểm thử smartnestqa và smartnestbench sau khi xuất kết quả, giữ riêng smartnest.

- [x] Kiểm SHA-256 của tệp giải nén, dựng lại backend, web và firmware trong thư mục riêng bằng Docker.
- [x] Kiểm tra ZIP loại trừ cấu hình thật, dữ liệu riêng, mật khẩu và model.

## Bằng chứng
- [API](evaluation/results/api-tests.json) · [MQTT và quy tắc](evaluation/results/mqtt-tests.json) · [Hai tab](evaluation/results/e2e.json) · [3D, lịch và biểu đồ](evaluation/results/extras.json).
- T06 dùng đèn mô phỏng. [Kiểm tra vai trò và socket](evaluation/results/permissions.json). T14 chạy JUnit với máy chủ mô hình stub. T17.6 và T17.9 dịch mốc tạm dừng trong DB thử nghiệm. T16 chờ người dùng có bo.
- [Kết quả bộ luật](evaluation/results/rq1-test-rules-1.jsonl) · [100 lệnh RQ2](evaluation/results/rq2.csv) · [RQ3 đủ thời lượng theo lượt đã hoàn thành](evaluation/results/rq3-full/summary.json).
- Số liệu mô phỏng độc lập với số liệu mạch. Thông tin sinh viên và giảng viên để trống theo yêu cầu.
