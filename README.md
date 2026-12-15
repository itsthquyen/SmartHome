# SmartNest AI

Trợ lý tiếng Việt và bộ mô phỏng nhà thông minh. [Tiến độ](CHECKLIST.md) · [Ma trận nghiệm thu](docs/acceptance.md) · [Đề cương](PLAN.md) · [Kiến trúc](docs/architecture.md) · [Hợp đồng](contracts/README.md) · [Thử phần cứng](firmware/esp32/README.md) · [Kết quả](evaluation/results/)

[Báo cáo](docs/report.md) · [Slide](docs/demo/slides.pdf) · [Video có phụ đề](docs/demo/smartnest.webm)

React → Nginx → Spring Boot ↔ PostgreSQL. Spring Boot ↔ Mosquitto ↔ Java Simulator hoặc ESP32. Spring AI có thể dùng llama.cpp cục bộ. Xem [ERD và sơ đồ tuần tự](docs/architecture.md).

**Máy hiện tại** đã bật dịch vụ AI cục bộ trong cùng dự án smartnest. Đăng nhập và đánh dấu Spring AI trong khung Trợ lý Nest để sử dụng. Bộ luật vẫn là mặc định. Tệp .env riêng không đi kèm ZIP.

## Chạy bằng Docker

Yêu cầu Docker Desktop dùng Linux containers và Node 22 trở lên cho bước tạo bí mật. Từ thư mục SmartHome chạy

```powershell
node scripts/init.mjs
docker compose up -d --build --wait
docker compose ps
```

Mở [SmartNest](http://localhost:18080). Dữ liệu được giữ trong volume pgdata. Lần đầu tải Maven và npm có thể lâu. Script khởi tạo không ghi đè .env đã có. Không cần chạy Java trực tiếp. Hệ thống đã chạy trên Docker Desktop, JVM 21 và PostgreSQL 16.9. Web dùng React 19, TypeScript, Vite, Three.js và Nginx. Backend dùng Spring Boot 4.0.8, Spring AI 2.0.3, Flyway, JDBC, Paho 1.2.5 và Mosquitto 2.0.22. Maven Wrapper 3.9.11. Không dùng dữ liệu cá nhân trong mô hình.

| Email mẫu | Nhà | Quyền |
|---|---|---|
| owner@nest.local | A | Chủ nhà, cấu hình, thử lỗi |
| member@nest.local | A | Xem và điều khiển |
| viewer@nest.local | A | Chỉ xem |
| other@nest.local | B | Chủ nhà B, dữ liệu riêng |

Mật khẩu demo chung là giá trị DEMO_PASSWORD trong .env sinh ở lần chạy đầu. Chỉ dùng những tài khoản này cho thử nghiệm trên máy cá nhân. Giá trị băm BCrypt được lưu khi seed lần đầu. Đổi riêng .env sau khi DB đã khởi tạo không đổi các bản ghi mật khẩu. Không gửi .env, work, log thô hoặc bản sao DB ra ngoài.

### Thử trong 3 phút

1. Bấm biểu tượng trên sơ đồ, xem trạng thái đến từ simulator và chọn Nhật ký để xem lệnh. Dùng “Xem tên trước khi điều khiển” nếu muốn xem chi tiết mà chưa gửi lệnh. Bấm tên phòng để phóng to. Tab Nhà 3D cho phép xoay, thu phóng và chọn chấm thiết bị. Các thiết bị mới thêm qua Quản lý nằm trong danh sách và dưới bản đồ, chưa được tự đặt tọa độ 3D.
2. Mở hai tab. Chat “Bật đèn” → “Phòng ngủ” → “Đèn học”, đợi xác nhận rồi gửi “Tắt nó đi”. Bộ luật mặc định hoạt động không cần mạng ngoài. Ngữ cảnh theo phiên có thể bị đặt lại khi dùng nhiều tab.
3. Trong Thử sự cố chọn đèn ngủ, thử Mất ACK, đợi hơn 5 giây. So sánh với Mất lệnh, mở Nhật ký và chọn Giải thích. Chủ nhà thấy sổ mô phỏng riêng. Tắt chế độ này bằng DEMO_MODE=false rồi chạy lại Compose. Tắt thử lỗi không biến hệ thống thành hệ thống sản xuất.
4. Tự động hóa mặc định tắt. Bật công tắc tổng và quy tắc quạt phòng ngủ rồi lưu. Ở Thử sự cố chọn nhiệt độ phòng ngủ và đặt 35°C, chờ 3 mẫu mới cách nhau 5 giây. Đặt 25°C để thử tắt. Điều khiển tay ưu tiên 15 phút. Mở kết quả 20 lần xét để kiểm tra. Kết thúc bằng đặt số đo Mặc định và tắt quy tắc. Tắt quy tắc không tự tắt quạt.
5. Tiện ích cho phép đặt một lịch trong 30 ngày và hủy nếu chưa đến hạn, xem số đo 24 giờ, nhập câu qua micro khi trình duyệt hỗ trợ. Xác nhận riêng trước khi ghi âm và sau khi nhận dạng. Dịch vụ nhận giọng nói của trình duyệt có thể cần Internet và chuyển âm thanh ra ngoài. Có thể gõ thay thế.
6. Chế độ mặc định dùng Java Simulator. Không có bo thật trong lần kiểm tra phần mềm. [Bản HTML cũ](docs/demo/smartnest.html) chạy độc lập và có dữ liệu riêng.

### Vận hành

```powershell
docker compose logs --tail 80 backend simulator broker
docker compose stop
docker compose start
docker compose up -d --build --wait
node scripts/backup.mjs --verify
```

Bản sao ở work/backups. Lệnh --verify phục hồi thử sang DB tạm có tên duy nhất và chỉ dọn DB đó. Khi cần phục hồi vào DB mới, tạo DB riêng bằng createdb, dùng docker compose cp để chép bản dump vào db:/tmp/restore.dump và chạy pg_restore -U smartnest --no-owner -d tên_db /tmp/restore.dump trong container db. Xác nhận dữ liệu trước khi đổi DB_URL ở compose.yaml. Dùng docker compose down để dừng và bỏ container, giữ nguyên volume. Không dùng down -v nếu còn cần dữ liệu.

- Nếu cổng bận, đổi WEB_PORT hoặc MQTT_PORT trong .env rồi chạy lại Compose. Cổng broker nội bộ là 1883, cổng host mặc định chỉ lắng nghe 127.0.0.1:18883. Nếu đổi cổng nối ESP32, cập nhật cả firmware.
- Khi chưa thấy thiết bị trực tuyến, chờ 1–2 chu kỳ cảm biến và xem log. Nếu phát hiện số đo cũ quá 15 giây, kiểm tra simulator có đang tạm dừng trong tab Thử sự cố không. Dùng Kết nối lại cho thiết bị bị ngắt. Lệnh hết hạn không tự gửi lại.
- Nếu gặp 401 hãy đăng nhập lại, 403 kiểm tra vai trò và token phiên, 409 kiểm tra lệnh đang chờ hoặc phiên bản quy tắc, 422 kiểm tra giới hạn. Mỗi người tối đa 40 tin nhắn và 120 lệnh tay trong một phút. Đăng nhập sai hoặc đúng đều tính trong giới hạn 40 lần/phút tại backend.
- Mặc định HTTP loopback. Chưa có TLS, vòng đời tài khoản sản xuất, sao lưu tự động hoặc phân cụm. Không dùng để cấp điện thật cho thiết bị gia dụng.

## AI cục bộ trong cùng dự án Docker

Chạy node scripts/ai.mjs từ thư mục gốc để tải Qwen2.5-1.5B-Instruct Q4_K_M, kiểm tra SHA-256 và đưa mô hình vào volume models. Không cần chạy lại nếu đã có trọng số trong volume. Máy chủ llama.cpp dùng cổng loopback 18084 và nằm trong dự án smartnest. Để kết nối từ backend, đặt COMPOSE_PROFILES=ai, CHAT_PROVIDER=openai, AI_MODEL=nest-local, AI_URL=http://inference:8080 và AI_KEY=local trong .env. Chạy docker compose up -d --wait rồi chọn Spring AI ở khung chat. Bộ luật vẫn là lựa chọn mặc định.

Không chia sẻ cổng suy luận ra Internet. Sau khi thử, có thể tắt lựa chọn mô hình bằng CHAT_PROVIDER=none, bỏ COMPOSE_PROFILES trong .env, chạy lại backend và dừng inference.

## AI tùy chọn

Để dùng máy chủ tương thích OpenAI có hỗ trợ tool calls, cấu hình CHAT_PROVIDER=openai, AI_URL, AI_KEY và AI_MODEL trong .env, sau đó chạy docker compose up -d --force-recreate --no-deps backend. Chỉ bật khi bạn đồng ý chuyển câu hiện tại tới máy chủ đã chọn. Không có khóa API thương mại trong dự án. Tắt bằng CHAT_PROVIDER=none. AI_DAILY_LIMIT mặc định 500 lượt dựa trên nhật ký theo ngày UTC, chưa phải giới hạn hóa đơn tiền tệ. Nếu mô hình không gọi đúng công cụ hoặc quá hạn 30 giây, trợ lý không tạo lệnh mới. Mọi lệnh đang có tiếp tục nhận ACK từ MQTT.

## Kiểm thử và tái lập

Các kịch bản ghi lệnh thật tới bộ giả lập. Chỉ chạy trên dữ liệu demo, không cắm bo. Dừng thử nghiệm khác trước khi đo hiệu năng độc lập. Các lệnh down --volumes trong mục này chỉ dọn dữ liệu của stack thử riêng sau khi đã lưu kết quả. Từ thư mục gốc dùng Node 24, Chrome và JDK 21+ nếu chạy Maven ngoài Docker.

```powershell
npm ci --prefix frontend
npm run build --prefix frontend
.\backend\mvnw.cmd -f backend/pom.xml test
node scripts/smoke.mjs
node scripts/verify.mjs
node frontend/test/e2e.mjs
node frontend/test/extras.mjs
```

smoke xuất lại OpenAPI. verify thay đổi dữ liệu mẫu và kiểm tra quyền. E2E quay WebM trong evaluation/results/videos. Chạy thử lỗi có thể để lại trạng thái đèn và nhật ký. Kết quả QA đã lưu. Bộ lệnh sau tạo lại stack tạm và xóa cả volume thử khi xong. Kiểm thử broker có chủ đích dừng dịch vụ, chỉ dùng dự án QA riêng, không dùng chung DB chính.

```powershell
$env:WEB_PORT='18083'
$env:MQTT_PORT='18886'
docker compose -p smartnestqa up -d --no-build --wait web
node scripts/mqtt-tests.mjs
docker compose -p smartnestqa down --volumes
Remove-Item Env:WEB_PORT, Env:MQTT_PORT
```

Xem [thực nghiệm](evaluation/README.md) để chạy RQ1–RQ3. Tài liệu API sinh từ mã ở [contracts/openapi.json](contracts/openapi.json).

## Tạo lại báo cáo và trình bày

Chạy `node scripts/report.mjs` để cập nhật [báo cáo](docs/report.md) và [slide HTML](docs/demo/slides.html) theo kết quả đã có. Dùng phím mũi tên để chuyển trang. `node frontend/test/slides.mjs` kiểm tra kích thước và tạo [PDF](docs/demo/slides.pdf). `node scripts/track.mjs --watch` theo dõi kết quả RQ3 trong phiên chạy và cập nhật riêng phần tiến độ trong CHECKLIST.md.

## Bản bàn giao cục bộ

Chạy node scripts/package.mjs sau khi cập nhật báo cáo và PDF để tạo SmartNest-handover.zip và SHA256SUMS.txt. Mỗi mục trong gói có mã SHA-256. Gói chỉ kèm tệp cấu hình mẫu, khi giải nén sang thư mục khác cần chạy node scripts/init.mjs. Nếu chuyển sang một máy khác, khởi tạo cơ sở dữ liệu mẫu riêng. Không chạy hai bản Compose trùng tên hoặc dùng .env mới với volume PostgreSQL cũ. Bộ firmware dùng thông tin mẫu, không chứa thông số bo thật.
