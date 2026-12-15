# Ma trận nghiệm thu SmartNest

Phạm vi kiểm tra là bản Docker với nhà A và B. Dữ liệu của QA và đo tải đã được xuất trước khi dọn hai dự án Docker tạm. Chỉ mở lại chúng khi chủ động chạy thử nghiệm mới.

| Yêu cầu | Trạng thái | Bằng chứng và giới hạn |
|---|---|---|
| F01 | Đạt trong demo | T01, T02. [API](../evaluation/results/api-tests.json), [cách ly sự kiện và thu hồi quyền](../evaluation/results/permissions.json) |
| F02 | Đạt trong demo | T03. Từ chối tên trùng, phòng không tồn tại, điều khiển khi vô hiệu hóa |
| F03 | Đạt trong demo | T04, T05. [Kiểm tra trùng mẫu, đảo thứ tự và miền giá trị](../evaluation/results/mqtt-tests.json). Thiết bị báo dữ liệu cũ khi dừng gửi |
| F04 | Đạt trong demo | T06–T10. [Hai tab](../evaluation/results/e2e.json), [100 lệnh](../evaluation/results/rq2.csv). T06 dùng đèn ảo |
| F05 | Đạt có giới hạn | T05, T11. Truy vấn trả số đo và thời điểm. Cách nói tự nhiên chưa được bao phủ hết |
| F06 | Đạt các kịch bản T11–T14, xem riêng RQ1 | [Bộ luật](../evaluation/results/rq1-test-rules-1.jsonl), [kiểm tra ngắt mô hình](../backend/src/test/java/vn/smartnest/ModelTest.java). T13 dùng hai tài khoản. Mục tiêu độ chính xác 90% được báo riêng |
| F07 | Đạt trong demo | T06, T15. Lọc theo thiết bị, nguồn, actor, phòng, mã, trạng thái, thời gian |
| F08 | Đạt trong demo | T07–T10 với MQTT QoS 1, kể cả khi broker ngừng, kết nối lại và khởi động lại backend |
| F09 | Chờ thiết bị | T16 chưa chạy. Đã [biên dịch](../evaluation/results/firmware.txt) firmware mẫu. [Phiếu đối chiếu 30 lượt](../firmware/esp32/hardware.csv) để trống |
| F10 | Đạt trong demo | T17.1–T17.10. T17.5 ở bộ API, các ca còn lại ở [bộ tích hợp](../scripts/mqtt-tests.mjs). Mốc 15 phút và 60 giây dịch trong DB thử |
| F11 | Đạt trong demo | T07, T08, T15. [Lệnh và sổ thực thi](../evaluation/results/rq2.json) không dùng ACK thay sổ riêng |
| F12 | Đạt theo mã lệnh | T18 kiểm tra giải thích ACK muộn và từ chối truy cập khác nhà. Chưa xác minh mọi cách diễn đạt câu hỏi mơ hồ |

## Đọc kết quả

- T01–T18 được theo dõi riêng trong [CHECKLIST.md](../CHECKLIST.md). Dấu hoàn thành ở mục lập trình không đồng nghĩa đã nghiệm thu phần cứng.
- Bản thử dùng PostgreSQL và Mosquitto thật trong Compose riêng cho kiểm thử thay cho Testcontainers. Chạy lại theo [README](../README.md). Mốc T14 dùng máy chủ đáp ứng giao thức OpenAI giả lập để có thể chủ động ngắt dịch vụ. RQ1 dùng đường suy luận thực riêng.
- [Bài thử chức năng mở rộng](../evaluation/results/extras.json) kiểm tra lịch một lần, hủy, dữ liệu theo giờ, WebGL và mức đèn. [Thử UI giọng nói](../evaluation/results/speech-stub.json) không ghi âm thật.
- Người dùng xác nhận chưa có mạch và chọn để trống thông tin sinh viên. Chưa nộp bài, chưa duyệt mẫu khoa, chưa diễn tập trên thiết bị trình chiếu. Không gắn nhãn đã nghiệm thu toàn đồ án.
