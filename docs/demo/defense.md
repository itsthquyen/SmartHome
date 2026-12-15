# Kịch bản 5 phút

Chuẩn bị sẵn hai phiên trình duyệt tách biệt cho chủ nhà và người xem. Tắt tự động hóa nếu không trình diễn quy tắc. Kiểm tra DEMO_MODE, health và mở sẵn bản ghi WebM để dự phòng. Không hiển thị tệp môi trường.

| Thời gian | Thao tác và câu hỏi |
|---|---|
| 0:00–0:40 | Mở sơ đồ, nêu phạm vi 10 khu vực và hai nhóm quyền. Nói rõ các thiết bị đang do Java Simulator mô phỏng. |
| 0:40–1:20 | Chọn phòng ngủ, hỏi nhiệt độ và so thời điểm với thẻ cảm biến. Mở Tiện ích để xem dữ liệu theo giờ. |
| 1:20–2:10 | Gõ “Bật đèn”, chọn phòng ngủ, chọn đèn học rồi gõ “Tắt nó đi”. Đối chiếu đèn ngủ không thay đổi ở tab thứ hai. |
| 2:10–3:10 | Đặt đèn ngủ về tắt. Chọn Mất ACK, xem trạng thái và chờ 5 giây. Đưa đèn về tắt rồi thử Mất lệnh. So hai mã trong Nhật ký và sổ giả lập. |
| 3:10–4:00 | Thử gửi “Bật đèn ngủ” bằng người xem. Chủ nhà bật quy tắc quạt, đọc lý do lần xét. Tắt quy tắc và quan sát quạt không bị tắt cưỡng bức. |
| 4:00–5:00 | Mở kết quả RQ1–RQ3. Thảo luận trường hợp bộ luật hiểu sai, giới hạn một kết nối MQTT cho nhiều thiết bị và việc thiếu dữ liệu phần cứng. |

## Câu trả lời cần phân biệt

- PUBACK xác nhận việc trao đổi ở MQTT. SmartNest chờ thêm phản hồi có mã lệnh và giá trị khớp từ thiết bị.
- Khi thiết bị thực thi mà mất ACK, kết quả lệnh vẫn chưa xác nhận. Sổ riêng của simulator giúp chấm thí nghiệm. Người dùng không thể suy ra nguyên nhân từ một lần hết hạn.
- ACK từ firmware chưa chứng minh bóng đèn phát sáng. Khi có phần cứng, ghi thêm quan sát độc lập và báo riêng.
- Nếu mất Internet, dùng bộ luật và đường tay. Trình bày rõ lúc nào đang sử dụng mô hình, bộ luật hoặc bản ghi.
- Nếu hỏi lý do chỉ đạt 82,5% ở bộ luật, xem nhật ký từng ca và thảo luận giới hạn nhận dạng cách nói gián tiếp. Không thay tập test để nâng kết quả.
