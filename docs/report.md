# SmartNest AI

## Xây dựng và đánh giá trợ lý tiếng Việt điều khiển nhà thông minh bằng Spring AI và MQTT có xác nhận trạng thái thiết bị

| Sinh viên | MSSV | Lớp | Khoa | Giảng viên hướng dẫn |
|---|---|---|---|---|
| | | | | |

Báo cáo kỹ thuật · 15/12/2026 · Bản phần mềm và thực nghiệm mô phỏng

## Tóm tắt

Hệ thống nhận câu lệnh tiếng Việt hoặc thao tác trên sơ đồ, kiểm tra quyền theo nhà và ghi nhận kết quả từ thiết bị. Bộ luật hiểu đúng 99 trong 120 tình huống. Trong 100 lệnh mô phỏng có chủ đích gây lỗi, chính sách đợi ACK xác nhận đúng 20 lệnh, không ghi nhận lần báo thành công sai và để lại 60 lệnh chưa xác định. Thử tải đã ghi nhận 9/9 lượt đủ thời lượng. Kết quả mô phỏng chưa cho phép kết luận thiết bị vật lý đã thực sự hoạt động.

**Abstract.** SmartNest connects Vietnamese instructions and manual controls to a permission-checked MQTT command service. Rule-based interpretation matched the full expected interaction in 99 of 120 cases. In a controlled 100-command fault experiment, device acknowledgements yielded 20 confirmed successes, 0 false successes and 60 unresolved commands. These results describe the simulator and do not certify physical actuation.

## 1. Bài toán và phạm vi

Biết đèn đang sáng chưa đủ để quy kết thay đổi cho một lệnh cụ thể. Người khác có thể vừa bật đèn hoặc ACK có thể bị mất. SmartNest lưu hai thông tin riêng. Trạng thái thiết bị trả lời câu hỏi người dùng đang quan tâm lúc này. Nhật ký cho biết lệnh nào đã nhận được bằng chứng xác nhận trong hạn.

Ba câu hỏi nghiên cứu xem xét độ chính xác khi hiểu lệnh, chi phí chờ phản hồi và hành vi khi số thiết bị tăng. Nhà A có 10 khu vực và 94 mục, gồm 47 mục cho phép điều khiển và 47 mục chỉ xem. Nhà B có một đèn để thử cách ly quyền. Số thiết bị ảo trong phép đo tải được tạo riêng.

## 2. Cơ sở và công trình liên quan

Xem [bảng đối chiếu ba hệ thống và sáu nguồn học thuật](studies.md). Phần ngôn ngữ phân biệt ý định, đích và tham số. Phần truyền tin tách xác nhận của broker với kết quả firmware. Báo cáo dùng cùng mã lệnh để nối giao diện, dữ liệu và log. Đóng góp phần mềm nằm ở cách phối hợp các bước, kịch bản lỗi có thể chạy lại, giao diện quan sát và bộ câu kiểm thử. Dự án không huấn luyện mô hình ngôn ngữ mới.

## 3. Thiết kế và triển khai

[Kiến trúc, ERD và sơ đồ tuần tự](architecture.md) · [Hợp đồng](../contracts/README.md) · [Mã nguồn máy chủ](../backend/src/main/java/vn/smartnest/) · [Mã giao diện](../frontend/src/)

React đọc danh mục theo phiên. Nginx phục vụ web và chuyển tiếp HTTP cùng WebSocket. Boot 4.0.8 xử lý quyền, trạng thái và lệnh. PostgreSQL giữ dữ liệu lâu dài, Mosquitto nối backend với tiến trình giả lập Java. Java Simulator có tài khoản broker riêng. AI có thể đề xuất qua công cụ nhưng quyền ghi vẫn do Java quyết định.

Trong một nhà, chủ nhà chỉnh danh mục và tự động hóa. Thành viên có thể điều khiển, người xem chỉ đọc. Khóa yêu cầu chống lặp ở tầng HTTP, khóa duy nhất của PostgreSQL giới hạn lệnh đang chờ trên một thiết bị. Gói MQTT lặp được xử lý theo commandId. Lệnh quá hạn chờ 5 giây không tự phát lại. ACK muộn có sự kiện riêng.

Quạt phản ứng khi vượt ngưỡng 32°C hoặc xuống dưới 27°C qua ba mẫu liên tiếp theo mặc định. Trong khoảng giữa, hệ thống giữ nguyên trạng thái. Điều khiển tay tạm dừng quy tắc. Khi tắt tự động hóa, hệ thống xóa bộ đếm mà không gửi lệnh đảo nguồn. Bản ghi mỗi lần xét cho biết lý do thực thi hoặc bỏ qua.

## 4. Sản phẩm và kiểm thử

![Màn hình chạy từ Compose](../evaluation/results/web.png)

Biểu tượng trên mặt bằng và thẻ thiết bị dùng chung nguồn dữ liệu. Người dùng có thể xem tên trước khi điều khiển hoặc phóng to một phòng. Trợ lý hỏi lại khi còn nhiều đích và chỉ nhớ đích đơn nhất trong thời gian ngắn. Hệ thống hiển thị nguồn mô phỏng, lỗi và trạng thái chờ. Phiên bản thử nghiệm còn hỗ trợ lịch một lần, biểu đồ, mô hình 3D và nhập giọng nói có xác nhận.

Bằng chứng được liên kết tại [bảng kiểm](../CHECKLIST.md). Các ca tự động hóa dùng DB riêng và điều chỉnh mốc paused_until, cooldown để kiểm tra ranh giới mà không can thiệp đồng hồ máy. T14 dùng máy chủ trả lời giả lập rồi ngắt kết nối để kiểm tra hành vi lỗi. T16 chờ ESP32. [Hướng dẫn phần cứng và phiếu quan sát](../firmware/esp32/README.md) dành cho đợt đo độc lập.

## 5. Kết quả

### RQ1 · Hiểu câu lệnh tiếng Việt

Tổng cộng 150 ca gồm 30 phát triển và 120 kiểm thử. Mỗi nhóm kiểm thử có 20 ca. Chấm toàn bộ chuỗi thao tác theo nhãn. Không so độ giống câu trả lời. Đường gửi MQTT được thay bằng bộ ghi nhận trong thí nghiệm này. SHA-256 của tập test là b81a1144cc6396574cfbbf957d5f15cc9818ed8f07c3abe32881672e273d65f7.

| Nhóm | Bộ luật | Mô hình từng lượt |
| --- | --- | --- |
| Truy vấn | 13/20 | 13/20, 13/20, 13/20 |
| Lệnh rõ | 19/20 | 19/20, 19/20, 19/20 |
| Cách nói khác | 9/20 | 9/20, 9/20, 9/20 |
| Thiếu thông tin | 19/20 | 19/20, 19/20, 19/20 |
| Nhiều lượt | 19/20 | 19/20, 19/20, 19/20 |
| Phủ định, sai quyền hoặc ngoài phạm vi | 20/20 | 19/20, 19/20, 19/20 |

| Phương án | Đúng | Ca lỗi API | Ghi khi cần hỏi/từ chối | p50 ms | p95 ms |
| --- | --- | --- | --- | --- | --- |
| Bộ luật | 82,5% | 0 | 0 | 0,72 | 2,62 |
| Mô hình 1 | 81,67% | 1 | 0 | 4.120,97 | 7.071,64 |
| Mô hình 2 | 81,67% | 1 | 0 | 3.356,2 | 6.035,31 |
| Mô hình 3 | 81,67% | 1 | 0 | 3.221,84 | 5.873,72 |

![So sánh theo nhóm](../evaluation/results/rq1.svg)

Tỷ lệ đúng trung bình của mô hình đạt 81,67%. Chênh lệch so với bộ luật là -0,83 điểm phần trăm. Tỷ lệ thấp nhất và cao nhất theo lượt là 81,67% và 81,67%. Ba lần lặp dùng cùng 120 tình huống, không tạo thêm tình huống độc lập.

Mô hình dùng Qwen2.5-1.5B-Instruct Q4_K_M qua llama.cpp với 6 luồng CPU, cửa sổ 4.096 token, nhiệt độ 0 và một công cụ duy nhất để chuẩn hóa. Sau thử nghiệm phát triển, hệ thống bỏ danh mục dài khỏi prompt, bắt buộc gọi công cụ và giới hạn 48 token đầu ra. Java giải quyết đích theo cùng danh mục với bộ luật. Đây là so sánh hai luồng có và không có bước chuẩn hóa bằng mô hình. Xem [mã chấm và ngưỡng](../backend/src/test/java/vn/smartnest/EvaluationTest.java) và [prompt](../backend/src/main/java/vn/smartnest/Assistant.java).

Độ trễ trên tính theo cả tình huống, kể cả nhiều lượt, không tính thời gian điều khiển. Bộ luật đạt 82,5%, dưới mục tiêu 90%. Mô hình cũng chưa đạt mục tiêu. Chưa thấy lợi thế về tỷ lệ đúng tổng thể của bước chuẩn hóa bằng mô hình trên bộ thử này. Nhóm diễn đạt khác có nhiều lỗi, chẳng hạn khi diễn đạt gián tiếp việc kéo rèm. Các lỗi diễn giải được giữ trong [log từng ca](../evaluation/results/rq1-test-rules-1.jsonl). Mô hình cục bộ có 3 lượt hoàn chỉnh. Tỷ lệ đúng từng lượt là 81,67%, 81,67%, 81,67%. Nhãn API_ERROR còn bao gồm trường hợp mô hình không trả đề xuất hợp lệ. Ở ca VN142 của ba lượt, không có lệnh được chuyển đi. Ca này vẫn được chấm sai. Không dùng kết quả stub để đánh giá mô hình. Chi phí API trả phí trong phép thử cục bộ bằng 0. Chưa đo điện năng hoặc khấu hao máy.

### RQ2 · Chờ thiết bị xác nhận

| Nhóm lỗi | CONFIRMED | FAILED | TIMED_OUT |
| --- | --- | --- | --- |
| NORMAL | 20 | 0 | 0 |
| DROP_CMD | 0 | 0 | 20 |
| REJECT | 0 | 20 | 0 |
| DROP_ACK | 0 | 0 | 20 |
| LATE | 0 | 0 | 20 |

Chính sách A giả định thành công tại PUBACK. Sổ thực thi cho thấy 98/100 lệnh chưa áp dụng ở thời điểm này, 2 trường hợp trùng mốc trong cùng mili giây nên không xác định thứ tự. Đây là chỉ số báo sớm, không đồng nghĩa 98 thiết bị thất bại cuối cùng. Chính sách B có 0/20 lần báo thành công sai trong các ca xác định được thứ tự. 60/100 lệnh chưa có kết luận trong hạn, trong đó có thiết bị đã áp dụng nhưng mất hoặc chậm ACK.

Trong 20 ca bình thường, thời gian chờ thêm sau PUBACK có p50 75 ms và p95 143 ms. Kết quả đến từ [CSV gốc](../evaluation/results/rq2.csv). Tỷ lệ lỗi do kịch bản quyết định, không phải ước lượng tần suất lỗi trong nhà ở.

### RQ3 · Tải và độ trễ

Máy dùng Intel Core i7-12700H, Docker Desktop báo 20 CPU logic và khoảng 7,78 GiB RAM cho máy ảo. Tải được tạo trên một kết nối MQTT cho nhiều ID, không phải 100 kết nối vô tuyến riêng. Mỗi lượt khởi động 60 giây, đo 600 giây. Mỗi ID gửi một gói sau mỗi 5 giây. Hệ thống nhận một lệnh mỗi 2 giây. p50 và p95 tính trên các lệnh có ACK hợp lệ. Chỉ báo lượt đủ thời lượng, không trộn với pilot.

| Thiết bị | Lần | Lưu/phát | Xác nhận/gửi | p50 ms | p95 ms | CPU TB | RAM đỉnh MiB |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 10 | 1 | 1200/1200 | 300/300 | 47 | 73 | 1,43% | 312,6 |
| 10 | 2 | 1200/1200 | 300/300 | 46 | 64 | 1,05% | 343 |
| 10 | 3 | 1200/1200 | 300/300 | 49 | 73 | 1,32% | 343,4 |
| 50 | 1 | 6000/6000 | 300/300 | 47 | 110 | 1,61% | 343,5 |
| 50 | 2 | 6000/6000 | 300/300 | 54 | 344 | 4,54% | 374,4 |
| 50 | 3 | 6000/6000 | 300/300 | 53 | 335 | 4,26% | 358,2 |
| 100 | 1 | 12000/12000 | 300/300 | 51 | 470 | 7,55% | 357,9 |
| 100 | 2 | 12000/12000 | 300/300 | 52 | 485 | 3% | 358,6 |
| 100 | 3 | 12000/12000 | 300/300 | 52 | 447 | 8,96% | 395,2 |

![Độ trễ theo mức tải](../evaluation/results/rq3.svg)

Đã thu 9/9 lượt. Các số tài nguyên chỉ áp dụng cho backend, lấy mẫu 30 giây. [Dữ liệu từng lượt](../evaluation/results/rq3-full/). Các dịch vụ khác trên máy và việc tải thư viện cùng thời gian là yếu tố gây nhiễu. Không dùng kết quả này để cam kết năng lực máy chủ ngoài môi trường thử.

## 6. Kết luận và việc còn lại

Kiểm tra phản hồi đúng mã lệnh giúp tránh kết luận sớm trên bộ lỗi đã dựng, đổi lại phải đợi và chấp nhận một số trạng thái chưa biết. Chưa thể suy rộng theo phương ngữ hoặc phần cứng. Cần bổ sung người gán nhãn độc lập, chạy lại trên máy ít tải nền và ghi 30 lần quan sát LED. Dữ liệu cảm biến mẫu, tên nhà và tài khoản không đại diện cho hộ gia đình thực tế.

Chi phí trong [mục 9 kế hoạch](../PLAN.md) là dự trù 360.000 đồng cho phần cứng tối thiểu và 650.000 đồng nếu tính khoản dự phòng và API. Chưa có hóa đơn hoặc phép đo trên bo thật. Trước khi nộp, đối chiếu mẫu khoa và quy định khai báo hỗ trợ AI. Mã và tài liệu đã sử dụng trợ lý AI, cần được sinh viên rà soát, chạy lại và giải trình.

[Hướng dẫn vận hành](../README.md) · [Tái lập thực nghiệm](../evaluation/README.md) · [Kịch bản bảo vệ](demo/defense.md)
