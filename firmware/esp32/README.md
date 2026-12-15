# Đèn và cảm biến phòng khách

Mạch chưa được thử trên bo thật. Dự án PlatformIO dùng ESP32 DevKitC V4 và BME280 I²C tương thích 3,3 V.

| ESP32 | Đầu còn lại | ID |
|---|---|---|
| GPIO18 | Điện trở 330 Ω rồi chân dương LED, chân âm về GND | d0 |
| GPIO21 | SDA BME280 | d13 và d14 |
| GPIO22 | SCL BME280 | d13 và d14 |
| 3V3, GND | Nguồn 3,3 V và GND của module tương thích | d13 và d14 |

Rút USB trước khi đổi dây. Dùng LED điện áp thấp trong mô hình, không dùng điện lưới. Kiểm tra nhãn module và chân bo trước khi cấp nguồn.

1. Chép `src/config.example.h` thành `src/smartnest_config.h` trong máy cá nhân. Điền Wi-Fi, mật khẩu của board từ BOARD_PASS và địa chỉ IP LAN của máy chạy Docker. Đồng hồ cần NTP nội bộ hoặc Internet. Không đưa file riêng vào Git.
2. Trong .env, đặt BOARD_ENABLED=true và MQTT_BIND bằng IP LAN cụ thể của máy. Chỉ dùng mạng thử nghiệm tin cậy. Khởi động lại bằng `docker compose up -d`. Khi đó simulator bỏ qua d0, d13 và d14. Broker dùng TCP 18883, tài khoản board, ACL giới hạn. Không mở cổng ra Internet.
3. Từ thư mục này chạy `pio run` và chỉ khi đã kiểm tra bo, chạy `pio run -t upload` rồi `pio device monitor`. Bản biên dịch kiểm tra bằng Docker chỉ dùng thông số giả. Không nạp bản đó cho buổi demo.
4. Quan sát mỗi 5 giây. So sánh nhiệt độ d13, độ ẩm d14 với Serial. Thiếu BME280 thì không tạo số đo thay thế. Thử bật tắt đèn, so commandId với Serial. Ghi 30 lượt riêng vào `hardware.csv`. ACK xác nhận firmware đã xử lý, cần quan sát trực tiếp LED.
5. Thử rút USB, kiểm tra ngoại tuyến và số đo cũ, cắm lại và kiểm tra không phát lại lệnh. Khi chuyển về mô phỏng, tắt bo trước, khôi phục BOARD_ENABLED=false và MQTT_BIND=127.0.0.1 rồi chạy lại Compose.

Bản firmware-example.bin được biên dịch thành công bằng cấu hình ví dụ để kiểm tra công cụ. Tệp này không chứa mật khẩu thật, không dùng để nạp trực tiếp. Xem [kết quả biên dịch](../../evaluation/results/firmware.txt).
