# Công trình và hệ thống liên quan

Rà soát ngày 14/12/2026. Bảng này dùng mô tả chính thức, trang công bố và phần tóm tắt của bài báo để xác định bài toán, dữ liệu hoặc phương pháp. Chưa tái lập kết quả của tác giả. Không so trực tiếp độ chính xác giữa các bộ dữ liệu khác nhau.

## Ba hệ thống tham khảo

| Hệ thống | Đặc điểm đã đối chiếu | Quyết định áp dụng vào SmartNest |
|---|---|---|
| [Home Assistant Assist](https://www.home-assistant.io/voice_control) | Điều khiển bằng ngôn ngữ tự nhiên, có phương án chạy trên phần cứng cá nhân | Duy trì điều khiển thủ công và bộ luật cục bộ khi dịch vụ AI không sẵn sàng |
| [openHAB Chat](https://www.openhab.org/docs/mainui/chat) | Giao diện trò chuyện tích hợp với trình diễn giải ngôn ngữ của hệ thống | Tách hội thoại, cơ chế nhận diện câu và dịch vụ tạo lệnh |
| [Google Home APIs](https://developers.home.google.com/apis/ios/automation/dsl/basic) | Minh họa tự động hóa với sự kiện khởi phát, điều kiện và hành động | Quy tắc quạt có điều kiện, ưu tiên tay và lịch sử giải thích từng lần xét |

## Năm nghiên cứu và một bản thảo

| Nguồn | Phạm vi | Liên hệ và giới hạn đối chiếu |
|---|---|---|
| [Building Vietnamese Conversational Smart Home Dataset and Natural Language Understanding Model, Interspeech 2022](https://www.isca-archive.org/interspeech_2022/nguyen22c_interspeech.html) | SmartNLU, nhận diện ý định và gán nhãn tham số trong nhà thông minh tiếng Việt | RQ1 chấm cả đích và tham số. Dữ liệu ở đây do dự án tự soạn, không dùng số của SmartNLU làm đường cơ sở |
| [MASSIVE, ACL 2023](https://aclanthology.org/2023.acl-long.235/) | Tài nguyên hiểu ngôn ngữ đa ngữ với 51 ngôn ngữ | Gợi ý tách ý định và thực thể khi gán nhãn. Bộ thử đơn ngữ của đồ án không đủ căn cứ so sánh xuyên ngôn ngữ |
| [HomeBench, ACL 2025](https://aclanthology.org/2025.acl-long.597/) | Yêu cầu hợp lệ và không hợp lệ trên một hoặc nhiều thiết bị | Đưa lệnh phủ định, ngoài giới hạn và mơ hồ vào đánh giá. SmartNest mới hỗ trợ một thao tác ghi mỗi lượt |
| [Exploring Large Language Models for Vietnamese Command Recognition in Smart Home Environments, IEEE](https://ieeexplore.ieee.org/abstract/document/11360265) | Nhận dạng lệnh nói tiếng Việt và đánh giá ý định trên VN-SLU | Chỉ chấm văn bản trong RQ1. Giọng nói là đầu vào tùy chọn, không đưa sai số nhận dạng âm thanh vào kết quả RQ1 |
| [From IoT to Cloud, Chalmers](https://research.chalmers.se/publication/523631) | Nghiên cứu giao tiếp MQTT với nhiều mức QoS và đường truyền | RQ2 so sánh mốc nhận của broker và mốc xử lý trong ứng dụng. RQ3 chỉ đo cấu hình Docker cục bộ |
| [SmartBench, bản thảo arXiv 2603.06636](https://arxiv.org/abs/2603.06636) | Đánh giá mô hình với trạng thái thiết bị và chuyển trạng thái bất thường | Cần lưu cả trạng thái và chuỗi sự kiện. Thử lỗi MQTT của đồ án chưa đánh giá suy luận bất thường theo thói quen sinh hoạt |

## Tài liệu kỹ thuật dùng cho thiết kế

- [MQTT 3.1.1 của OASIS](https://docs.oasis-open.org/mqtt/mqtt/v3.1.1/os/mqtt-v3.1.1-os.html) và [cấu hình Mosquitto](https://mosquitto.org/man/mosquitto-conf-5.html).
- [Spring AI Tool Calling](https://docs.spring.io/spring-ai/reference/api/tools.html) và [Spring Security Crypto](https://docs.spring.io/spring-security/reference/features/integrations/cryptography.html).
- [ESP32 DevKitC V4](https://docs.espressif.com/projects/esp-dev-kits/en/latest/esp32/esp32-devkitc/user_guide.html) và [Arduino-ESP32 I²C](https://docs.espressif.com/projects/arduino-esp32/en/latest/api/i2c.html).
