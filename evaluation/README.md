# Cách chạy thử nghiệm

Ghi lại phiên bản triển khai trước khi chạy lại. Dùng dữ liệu tổng hợp, không dùng nhà thật. Sao lưu results trước mỗi lần chạy vì các tệp cùng tên sẽ được thay thế.

## RQ1

Đầu vào datasets/dev.jsonl gồm 30 ca và datasets/test.jsonl gồm 120 ca. Mỗi nhóm lần lượt có 5 và 20 ca. Một dòng là một tình huống độc lập. Kiểm tra từng lượt, kể cả hỏi lại và từ chối. Dấu + là bật, − là tắt, r là đọc, ? là hỏi lại, ! là không ghi. Số sau dấu hai chấm là mức thiết bị. JUnit dùng dữ liệu seed cố định và thay điểm gửi lệnh bằng bộ ghi nhận. Tách lời đề xuất trước kiểm tra quyền ra khỏi quyết định cuối. Không phát MQTT khi đánh giá ngôn ngữ. Chỉ tính đúng nếu tất cả lượt khớp. Bộ dữ liệu do dự án tạo, chưa có rà nhãn độc lập. Không dùng bộ test này làm tập tinh chỉnh.

```powershell
.\backend\mvnw.cmd -f backend/pom.xml test "-Ddataset=dev"
.\backend\mvnw.cmd -f backend/pom.xml test "-Ddataset=test"
.\backend\mvnw.cmd -f backend/pom.xml test "-Ddataset=dev" "-Dai=true"
.\backend\mvnw.cmd -f backend/pom.xml test "-Ddataset=test" "-Dai=true"
```

Hai lệnh cuối cần máy chủ suy luận cục bộ có tool calling tại 127.0.0.1:18084, model nest-local. Tập test AI lặp 3 lần. Mỗi lượt có giới hạn chờ. Không gộp lỗi dịch vụ với số lần hiểu đúng. Mốc độ trễ trong JSONL gồm thời gian toàn tình huống, không phải thời gian gửi MQTT. Kết quả model stub chỉ dùng để kiểm thử mất kết nối.

## RQ2

Chạy node evaluation/rq2.mjs khi bộ demo đang hoạt động và không có lệnh khác. Chọn 20 thiết bị khả dụng không thuộc nhóm quạt theo thứ tự slot, lặp cùng tập cho mỗi nhóm, đảo trạng thái đầu mỗi lệnh. Cần DEMO_MODE=true và BOARD_ENABLED=false. Ghi sổ thực thi tại simulator tách ACK. Máy chủ và simulator dùng đồng hồ của Docker Desktop. A đối chiếu thời điểm lưu sự kiện PUBACK với applied, B dùng thời điểm nhận ACK đúng. Thời gian có độ phân giải mili giây. TIE được báo riêng. FALSE nếu chưa thực thi tại thời điểm báo, kể cả nếu thiết bị thực thi sau đó. Không suy ra tỉ lệ lỗi ngoài thực tế vì bộ thử chủ động chia đều lỗi.

## RQ3

```powershell
$env:WEB_PORT='18082'
$env:MQTT_PORT='18885'
docker compose -p smartnestbench up -d --no-build --wait web
node evaluation/rq3.mjs --pilot
node evaluation/rq3.mjs
docker compose -p smartnestbench down --volumes
Remove-Item Env:WEB_PORT, Env:MQTT_PORT
```

Tách mạng, PostgreSQL và Mosquitto theo tên dự án. Không chạy Java Simulator trên stack đo. Bộ phát MQTT.js thay simulator để kiểm soát được số gói thực gửi. Mỗi ID có cả năng lực gửi nhiệt độ và nhận lệnh điều khiển giả lập. Dùng một kết nối MQTT cho nhiều thiết bị logic. Đây là thử tải backend, không mô phỏng hàng trăm kết nối Wi-Fi. Dữ liệu mẫu khác không gửi cảm biến. Ghi lại cpu và memory của container backend bằng docker stats mỗi 30 giây.

Bản pilot khởi động 5 giây, đo 15 giây một lần mỗi mức. Bản đầy đủ chạy nối tiếp 10, 50 và 100 thiết bị, ba lần mỗi mức. Mỗi lượt khởi động 60 giây, đo 600 giây, gửi telemetry mỗi 5 giây, một lệnh mỗi 2 giây. Khoảng 99 phút cộng chi phí xuất tệp. Mỗi lượt có bootId riêng, mẫu số là số gói gửi thành công ở phía phát. ACK hợp lệ đo từ issued đến acknowledged, chỉ tính phân vị trên các lệnh đã xác nhận. Dữ liệu gốc tách theo lượt, summary.json chỉ cập nhật sau khi xuất xong từng lượt. Tải nền từ tác vụ biên dịch và các ứng dụng khác có thể ảnh hưởng kết quả.


## Môi trường suy luận

Lần đánh giá này dùng Qwen2.5-1.5B-Instruct Q4_K_M qua llama.cpp, 6 luồng CPU, 1 slot, ngữ cảnh 4.096 token. Hàm propose chỉ chuẩn hóa câu hiện tại, không nhận danh mục thiết bị. Java kiểm tra đích và quyền sau đó. Thời hạn 30 giây. Tệp scripts/ai.mjs khóa mã bản sửa và SHA-256 của trọng số. Mô hình tải từ [Qwen](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF) sử dụng riêng tại máy, không nằm trong gói mã nguồn. Để dựng lại, chạy node scripts/ai.mjs trước bài kiểm thử. Tệp dữ liệu khóa theo SHA-256 trong báo cáo. Bài đánh giá dùng snapshot cố định và chỉ ghi nhận đề xuất, không điều khiển nhà đang chạy.
