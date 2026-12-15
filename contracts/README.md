# Giao tiếp SmartNest 1.0

[OpenAPI do Springdoc xuất](openapi.json) · [JSON Schema](mqtt.schema.json) · [ACL](../infra/mosquitto/acl)

## HTTP

Tất cả đường dẫn bên dưới nối sau /api/v1. Nhận cookie JSESSIONID và csrf tại GET /csrf, gửi X-CSRF-Token trong mọi yêu cầu ghi. POST /auth/login nhận email và password. Sau đăng nhập, thay cả cookie và token bằng cặp trả về. GET /me trả tài khoản, vai trò, nhà và các chế độ. Không lấy quyền từ JSON của client. Các endpoint dùng Map có ví dụ cụ thể bên dưới.

| Endpoint trong /homes/{h} | Nội dung ví dụ |
|---|---|
| POST /rooms | `{"name":"Phòng đọc"}` |
| POST /devices | `{"room":"Phòng đọc","name":"Đèn bàn","kind":"dim"}` |
| PATCH /devices/{d} | `{"enabled":false}` hoặc đổi room, name |
| PATCH /members | `{"email":"member@nest.local","role":"VIEWER"}` hoặc REMOVE, MEMBER, OWNER |
| POST /devices/d3/commands | `{"power":true,"level":80}` kèm Idempotency-Key riêng. Trả HTTP 202 và commandId |
| POST /chat/messages | `{"sessionId":"demo","message":"Bật đèn học","ai":false,"requestKey":"ngau-nhien"}` |
| POST /chat/messages | `{"message":"Giải thích","commandId":"…"}` chỉ đọc |
| PATCH /automation | `{"enabled":true}` |
| POST /automation/rules | `{"device":"d4","sensor":"d13","enabled":false,"onAbove":32,"offBelow":27,"samples":3,"fanLevel":2,"manualPauseMin":15}` |
| PATCH /automation/rules/fan-bedroom | `{"enabled":true,"version":1}` cần dùng version hiện tại |
| POST /lab/d23 | `{"mode":"VALUE","value":35}` hoặc PAUSE, RESET, OFFLINE, ONLINE, chỉ tài khoản chủ nhà ở demo |
| POST /schedules | `{"device":"d3","power":false,"due":"2027-01-01T12:00:00Z"}` thay due bằng mốc tương lai trong 30 ngày. DELETE /schedules/{id} để hủy khi còn chờ |

Lọc GET /commands bằng id, source, room, actor, device, status, from, to và page tính từ 0. GET /commands/{id} trả events theo thứ tự ghi. Sổ thực thi SIMULATOR chỉ trả cho chủ nhà ở chế độ demo. /devices/{id}/readings phân trang 200 mẫu, /hourly tổng hợp từng giờ trong 24 giờ gần nhất. WebSocket /ws cùng origin, mang phiên hiện hành. Server chỉ gửi tín hiệu đổi dữ liệu gồm home và type. Client đọc lại REST có kiểm tra quyền sau thông báo, khi kết nối lại và mỗi 5 giây. Không đăng ký topic tùy ý.

## MQTT

Gốc smartnest/v1/{home}/{device}/. Dùng tên ổn định như home-a/d0. MQTT 3.1.1, clean session. Bản tin cmd và ack QoS 1 không retain, state và availability QoS 1 có retain, telemetry QoS 0 không retain. Các topic smartnest/lab chỉ phục vụ giả lập. Kênh control dùng cho thử lỗi. Giá trị power=false dừng thiết bị, level lưu mức để bật lại. Chuyển quạt về 0 ở giao diện hội thoại được mã hóa bằng power=false. Bảng payload bên dưới minh họa một chu kỳ, không phát lại nguyên mẫu hết hạn.

```json
{
  "cmd":{"schemaVersion":1,"commandId":"a5e0c861-7c16-44d3-b6a9-ebc338c652ad","action":"SET_POWER","issuedAt":"2026-12-14T12:00:00Z","expiresAt":"2026-12-14T12:00:05Z","params":{"power":true,"level":0}},
  "state":{"bootId":"trial","seq":3,"reported":{"power":true,"level":0}},
  "ack":{"schemaVersion":1,"commandId":"a5e0c861-7c16-44d3-b6a9-ebc338c652ad","bootId":"trial","seq":4,"result":"APPLIED","reported":{"power":true,"level":0}},
  "telemetry":{"bootId":"trial","seq":5,"metric":"temperature","value":29.4},
  "availability":true
}
```

Bộ mô phỏng có thể nhận thêm fault. Chỉ chủ nhà được dùng lỗi trong chế độ demo. Các mã gồm DROP_CMD, REJECT, DROP_ACK, LATE, WRONG_ID, WRONG_VALUE, DUPLICATE. ACK muộn không sửa kết luận tại mốc 5 giây. Phần cứng sử dụng d0, d13 và d14. Dữ liệu retained chỉ dùng cho trạng thái. Phản hồi MQTT từ broker chưa đủ để kết luận thiết bị đã áp dụng.
