# Kiến trúc triển khai

```mermaid
flowchart LR
 Browser[React và Three.js] -->|HTTP và WS| N[Nginx]
 N --> S[Spring Boot]
 S -->|JDBC và Flyway| DB[(PostgreSQL)]
 S -->|đề xuất công cụ| AI[Spring AI tùy chọn]
 S <--> M[Mosquitto]
 M <--> J[Java Simulator]
 M <--> E[ESP32 tùy cấu hình]
```

## ERD rút gọn theo migration

```mermaid
erDiagram
 users ||--o{ home_members : email
 homes ||--o{ home_members : home
 homes ||--o{ rooms : home
 rooms ||--o{ devices : "home,room"
 devices ||--o{ commands : "home,device"
 users ||--o{ commands : actor
 commands ||--o{ events : command
 devices ||--o{ readings : "home,device"
 devices ||--o{ rules : "sensor or fan"
 rules ||--o{ runs : rule
 commands o|--o{ runs : command
 devices ||--o{ schedules : device
 homes ||..o{ audit : home
 homes ||..o{ chats : home
```

## Vòng đời một lệnh

```mermaid
sequenceDiagram
 participant User as Web
 participant API as Java
 participant DB as PostgreSQL
 participant B as Broker
 participant D as Thiết bị
 User->>API: POST lệnh và Idempotency-Key
 API->>API: Kiểm tra quyền, giới hạn và ngoại tuyến
 API->>DB: Ghi PENDING và chặn lệnh chờ thứ hai
 API->>B: cmd QoS 1
 B-->>API: PUBACK
 B->>D: cmd
 opt Thiết bị áp dụng
 D-->>B: state
 B-->>API: Cập nhật nếu boot và seq hợp lệ
 end
 alt ACK đúng, APPLIED và giá trị khớp
 D-->>B: ack
 B-->>API: ack
 API->>DB: CONFIRMED
 else Thiết bị từ chối
 API->>DB: FAILED
 else Quá hạn 5 giây
 API->>DB: TIMED_OUT
 opt ACK đến sau
 API->>DB: Thêm LATE_ACK
 end
 end
 API-->>User: WS báo thay đổi, web tải snapshot
```

## Quyết định và giới hạn

- Dùng JDBC với Flyway để nhìn rõ khóa duy nhất cho lệnh đang chờ, quy tắc phiên bản và truy vấn dữ liệu theo thời gian. Trạng thái mới nhất đặt trên devices. Các tên bảng triển khai ở [migration](../backend/src/main/resources/db/migration/).
- Dùng Paho và WebSocket thuần thay cho adapter Spring Integration và STOMP. Cookie phiên và CSRF do ứng dụng kiểm tra, BCrypt dùng Spring Security Crypto. Chỉ chạy một instance backend. Khi nhân bản phải thay khóa trong bộ nhớ và phiên nội bộ bằng cơ chế dùng chung.
- AI chỉ đề xuất câu chuẩn qua công cụ propose. Chính Java chọn thiết bị, kiểm tra quyền và gửi lệnh. Ngữ cảnh lưu một đích gần nhất và câu đang chờ làm rõ. Hết hạn sau 5 phút. Chỉ gửi câu hiện tại, giữ danh mục thiết bị và lịch sử nhà ở phía Java.
- Simulator cùng JAR với backend nhưng có entrypoint riêng, không có mật khẩu DB. Các ID d0, d13, d14 được bỏ khỏi cấu hình mô phỏng khi kích hoạt bo. ACL cho tài khoản mô phỏng rộng để tạo nhiều thiết bị động. Mạng này chỉ dành cho phòng thử nghiệm.
- Dữ liệu đo và lịch sử xét quy tắc, hội thoại có tác vụ dọn sau 30 ngày. Sao lưu riêng trước thí nghiệm quan trọng. Không mở mật khẩu demo, cổng MQTT hoặc dashboard ra Internet.
