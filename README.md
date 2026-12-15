# SmartNest AI

Điều khiển nhà thông minh bằng tiếng Việt, theo dõi thiết bị trên sơ đồ 2D và 3D, tra cứu kết quả từng lệnh qua MQTT. SmartNest lưu riêng **trạng thái thiết bị** và **kết quả của lệnh**. Nếu đèn báo đang sáng nhưng thiếu phản hồi khớp mã lệnh sau 5 giây, giao diện vẫn ghi “Chưa xác nhận”.

[Chạy trên máy mới](#chay-nhanh) · [Đăng nhập](#dang-nhap) · [Thử tính năng](#dung-thu) · [AI cục bộ](#ai-cuc-bo) · [Xử lý lỗi](#xu-ly-loi) · [Video demo](docs/demo/smartnest.webm)

Bản mặc định dùng Java Simulator và bộ luật tiếng Việt. Nhà mẫu có **10 khu vực, 47 mục điều khiển và 47 mục chỉ xem**. Chỉ cần Git và Docker để chạy bản này. Bạn có thể thêm mô hình AI cục bộ hoặc bo ESP32 sau.

![Giao diện SmartNest với sơ đồ 10 khu vực và trợ lý tiếng Việt](evaluation/results/web.png)

<a id="chay-nhanh"></a>
## 1. Chạy trên máy mới bằng Docker

Quy trình này tạo một bộ dữ liệu demo mới. Lịch sử, tài khoản đã sửa và cấu hình riêng trên máy cũ nằm ngoài Git. Nếu cần chuyển cả dữ liệu, hãy đọc [phần sao lưu](#sao-luu) trước khi khởi tạo.

### Bước 1. Chuẩn bị máy

| Thành phần | Cách chuẩn bị |
|---|---|
| Git | Cài [Git](https://git-scm.com/downloads) để tải mã nguồn. |
| Windows hoặc macOS | Cài và mở [Docker Desktop](https://docs.docker.com/get-docker/). Trên Windows, dùng Linux containers. |
| Linux | Cài Docker Engine và [Docker Compose plugin](https://docs.docker.com/compose/install/). |
| Mạng và cổng | Lần đầu cần Internet để tải image và thư viện. Cổng mặc định trên máy là `18080` cho web và `18883` cho MQTT. |

Mở **PowerShell** trên Windows hoặc **Terminal** trên macOS/Linux. Kiểm tra cả ba lệnh sau.

```sh
git --version
docker version
docker compose version
```

`docker version` cần hiển thị cả **Client** và **Server**. Nếu chỉ có Client, hãy khởi động Docker trước khi tiếp tục. Java, Maven, Node.js, PostgreSQL và Mosquitto đều có thể chạy trong container.

### Bước 2. Clone nhánh main

Chạy trong thư mục bạn muốn dùng để lưu dự án.

```sh
git clone --branch main --single-branch https://github.com/itsthquyen/SmartHome.git
cd SmartHome
```

Từ đây, chạy các lệnh tại thư mục **SmartHome** chứa [compose.yaml](compose.yaml). Nếu GitHub yêu cầu đăng nhập, dùng tài khoản có quyền đọc kho mã nguồn.

### Bước 3. Tạo cấu hình riêng cho máy mới

Chọn **một** lệnh phù hợp. [scripts/init.mjs](scripts/init.mjs) sinh mật khẩu ngẫu nhiên cho cơ sở dữ liệu, MQTT, ESP32 và các tài khoản demo. Script giữ nguyên `.env` nếu tệp đã tồn tại.

**Windows · PowerShell**

```powershell
docker run --rm --mount "type=bind,source=${PWD},target=/app" -w /app node:22-alpine node scripts/init.mjs
```

**macOS hoặc Linux · Bash/Zsh**

```bash
docker run --rm --user "$(id -u):$(id -g)" --mount "type=bind,source=${PWD},target=/app" -w /app node:22-alpine node scripts/init.mjs
```

**Nếu máy đã có Node.js 22 trở lên**, có thể dùng lệnh ngắn thay cho hai cách trên.

```sh
node scripts/init.mjs
```

> [!IMPORTANT]
> Không chép `.env.example` thành `.env` trước khi chạy script. Tệp mẫu có các mật khẩu trống, còn script không ghi đè tệp đã có. Giữ kín `.env` và không đưa tệp này lên GitHub.

### Bước 4. Kiểm tra cấu hình, dựng image và khởi động

```sh
docker compose config --quiet
docker compose build backend web broker
docker compose up -d --no-build --wait
docker compose ps -a
```

- Lệnh đầu kiểm tra cấu hình mà không in các mật khẩu đã nạp. Nếu có lỗi, sửa lỗi đó trước khi build.
- `backend` và `simulator` dùng chung image Java. Ba mục tiêu build ở trên đã bao gồm mã của cả hai. Docker tự tải các image còn lại khi khởi động.
- Lần đầu, Maven và npm có thể mất vài phút hoặc lâu hơn để tải phụ thuộc. Khi PostgreSQL sẵn sàng, Flyway tạo cấu trúc dữ liệu và backend tạo nhà mẫu, phòng, thiết bị cùng tài khoản.

### Bước 5. Xác nhận đã chạy thành công

| Dịch vụ | Trạng thái mong đợi | Vai trò |
|---|---|---|
| `web` | Running / Up | Nginx phục vụ React và chuyển tiếp API, WebSocket |
| `backend` | Up (healthy) | Spring Boot xử lý quyền, hội thoại, lệnh và tự động hóa |
| `db` | Up (healthy) | PostgreSQL lưu dữ liệu |
| `broker` | Running / Up | Mosquitto chuyển bản tin MQTT |
| `simulator` | Running / Up | Giả lập thiết bị và gửi số đo |
| `mqtt-init` | **Exited (0)** | Đã tạo xong thông tin đăng nhập MQTT, sau đó thoát bình thường |

Mở [trang kiểm tra sức khỏe](http://localhost:18080/actuator/health). Khi thấy `"status":"UP"`, truy cập **[http://localhost:18080](http://localhost:18080)**. Tất cả dịch vụ thuộc một dự án Compose tên `smartnest`. Dịch vụ `inference` chỉ xuất hiện khi bật AI cục bộ.

<a id="dang-nhap"></a>
## 2. Đăng nhập

Lần đầu hãy dùng **`owner@nest.local`**. Mật khẩu là phần sau dấu `=` trên dòng `DEMO_PASSWORD` trong `.env` **của máy vừa cài**. Mỗi lần khởi tạo mới sinh một mật khẩu khác.

Để xem riêng dòng mật khẩu trên máy cá nhân, dùng một trong hai lệnh sau. Tránh thực hiện khi đang chia sẻ màn hình.

```powershell
# Windows PowerShell
Select-String -Path .env -Pattern '^DEMO_PASSWORD='
```

```bash
# macOS / Linux
grep '^DEMO_PASSWORD=' .env
```

| Email | Nhà | Quyền |
|---|---|---|
| `owner@nest.local` | A | Chủ nhà, quản lý thành viên, thiết bị, quy tắc và thử sự cố |
| `member@nest.local` | A | Xem và điều khiển |
| `viewer@nest.local` | A | Chỉ xem |
| `other@nest.local` | B | Chủ nhà B, dùng để kiểm tra cách ly dữ liệu |

Bốn tài khoản dùng chung mật khẩu demo lúc khởi tạo. Backend lưu mật khẩu đã băm trong PostgreSQL. Thay `DEMO_PASSWORD` trong `.env` sau lần khởi tạo đầu tiên sẽ không đổi mật khẩu của tài khoản đã có.

<a id="dung-thu"></a>
## 3. Thử ngay sau khi đăng nhập

| Bạn muốn kiểm tra | Thao tác | Kết quả mong đợi |
|---|---|---|
| Điều khiển trực tiếp | Mở hai tab cùng nhà, bấm đèn học ở tab đầu | Cả hai tab cùng cập nhật. Nhật ký ghi mã lệnh và kết quả. |
| Hội thoại | Gõ “Bật đèn”, chọn “Phòng ngủ” rồi “Đèn học”. Đợi xác nhận và gõ “Tắt nó đi”. | Trợ lý hỏi rõ đích, sau đó tắt đúng đèn học. |
| Mất phản hồi | Trong **Thử sự cố**, chọn đèn ngủ, bấm **Mất ACK** và đợi 5 giây. Sau đó thử **Mất lệnh**. | Cả hai lệnh đều chưa xác nhận. Chỉ ca mất ACK làm đèn đổi trạng thái. Xem **Nhật ký** để so sánh. |
| Tự động hóa | Bật công tắc tổng, bật và lưu quy tắc quạt phòng ngủ. Đặt cảm biến phòng ngủ ở 35°C rồi 25°C. | Sau ba mẫu liên tiếp ở mỗi ngưỡng, quạt bật rồi tắt nếu không trong thời gian ưu tiên tay. |
| Tiện ích | Mở **Nhà 3D** hoặc **Tiện ích** | Xoay mô hình, đặt lịch một lần, xem biểu đồ 24 giờ hoặc nhập lệnh bằng giọng nói khi trình duyệt hỗ trợ. |

Khi thử xong, trả cảm biến về **Mặc định** và tắt quy tắc. Điều khiển tay mặc định tạm dừng tự động hóa trong 15 phút. Tắt quy tắc giữ nguyên trạng thái quạt. Chức năng giọng nói yêu cầu xác nhận trước khi thu âm và trước khi gửi câu. Trình duyệt có thể dùng dịch vụ nhận dạng bên ngoài.

<a id="ai-cuc-bo"></a>
## 4. Bật Spring AI cục bộ (tùy chọn)

Bộ luật tiếng Việt hoạt động ngay sau bước 5. Muốn thử Qwen qua Spring AI, hãy chuẩn bị thêm **Node.js 22+**, `curl`, Internet cho lần tải đầu và cổng `18084` còn trống. Mô hình Qwen2.5-1.5B-Instruct Q4_K_M có dung lượng khoảng 1,12 GB, chưa tính image llama.cpp và bản sao trong volume Docker.

1. Chạy lệnh sau trong thư mục gốc. [Script AI](scripts/ai.mjs) tải tệp vào `work/qwen.gguf`, kiểm tra SHA-256, chép vào volume `models` rồi đợi máy chủ suy luận sẵn sàng.

   ```sh
   node scripts/ai.mjs
   ```

2. Mở `.env` bằng trình soạn thảo. Thêm hoặc cập nhật đúng năm dòng dưới đây, giữ nguyên các mật khẩu đã tạo. `AI_KEY=local` là giá trị dành cho máy chủ cục bộ.

   ```dotenv
   COMPOSE_PROFILES=ai
   CHAT_PROVIDER=openai
   AI_MODEL=nest-local
   AI_URL=http://inference:8080
   AI_KEY=local
   ```

3. Áp dụng cấu hình và kiểm tra một truy vấn nhiệt độ.

   ```sh
   docker compose up -d --no-build --wait
   node scripts/ai-smoke.mjs
   ```

4. Đăng nhập lại, đánh dấu **Spring AI** trong khung **Trợ lý Nest** rồi hỏi “Nhiệt độ phòng ngủ”. Khi bỏ chọn, chat quay về bộ luật. Mô hình chuẩn hóa câu hiện tại, còn Java xác định thiết bị và kiểm tra quyền.

Để giải phóng tài nguyên, bỏ dòng `COMPOSE_PROFILES=ai`, đặt `CHAT_PROVIDER=none`, lưu `.env` rồi chạy hai lệnh sau. Trọng số vẫn ở volume `models`.

```sh
docker compose up -d --no-deps --wait backend
docker compose --profile ai stop inference
```

<details>
<summary>Dùng dịch vụ tương thích OpenAI thay cho mô hình cục bộ</summary>

Chọn dịch vụ có hỗ trợ gọi công cụ, bỏ `COMPOSE_PROFILES=ai` và cấu hình `CHAT_PROVIDER=openai`, `AI_URL`, `AI_MODEL`, `AI_KEY` trong `.env`. Chạy `docker compose up -d --no-deps --wait backend` để áp dụng. Chỉ bật khi bạn đồng ý gửi nội dung câu hiện tại tới dịch vụ đó. `AI_DAILY_LIMIT` mặc định là 500 lượt mỗi ngày UTC. Chi phí phụ thuộc vào nhà cung cấp.

</details>

## 5. Vận hành và cập nhật

Chạy các lệnh tại thư mục chứa `compose.yaml` của bản cài đặt tương ứng.

| Mục đích | Lệnh |
|---|---|
| Xem trạng thái, kể cả dịch vụ đã thoát | `docker compose ps -a` |
| Xem 80 dòng log gần nhất | `docker compose logs --tail 80 backend simulator broker web` |
| Theo dõi log đến khi nhấn Ctrl+C | `docker compose logs -f backend simulator` |
| Tạm dừng | `docker compose stop` |
| Chạy lại sau khi dừng | `docker compose up -d --no-build --wait` |
| Gỡ container và mạng, giữ volume dữ liệu | `docker compose down` |

**Cập nhật từ GitHub.** Sao lưu trước khi nâng cấp, kiểm tra các thay đổi cục bộ bằng `git status` rồi chạy trên nhánh `main`.

```sh
git pull --ff-only origin main
docker compose build backend web broker
docker compose up -d --no-build --wait
docker compose ps -a
```

<a id="sao-luu"></a>
### Sao lưu và chuyển dữ liệu

[Script sao lưu](scripts/backup.mjs) cần Node.js trên máy và dịch vụ `db` đang chạy. Lệnh sau tạo bản dump trong `work/backups/`, phục hồi thử vào cơ sở dữ liệu tạm, kiểm tra số thiết bị rồi dọn cơ sở dữ liệu tạm.

```sh
node scripts/backup.mjs --verify
```

Nếu cần giữ dữ liệu từ máy cũ, hãy chuyển bản dump qua kênh riêng. Trên máy đích, tạo `.env` mới và dựng hệ thống theo mục 1. Khôi phục vào **một cơ sở dữ liệu riêng** để đối chiếu trước khi chuyển ứng dụng sang đó. Ví dụ dưới đây dùng tên `smartnest_restore` chưa tồn tại. Thay `ban-sao.dump` bằng tệp đã chuyển.

```sh
docker compose cp ./ban-sao.dump db:/tmp/restore.dump
docker compose exec -T db createdb -U smartnest smartnest_restore
docker compose exec -T db pg_restore -U smartnest --exit-on-error --no-owner -d smartnest_restore /tmp/restore.dump
docker compose exec -T db psql -U smartnest -d smartnest_restore -c "SELECT count(*) FROM devices;"
```

Sau khi kiểm tra dữ liệu, đổi `DB_URL` của `backend` trong `compose.yaml` thành `jdbc:postgresql://db:5432/smartnest_restore` và chạy `docker compose up -d --no-deps --wait backend`. Tài khoản trong bản khôi phục dùng mật khẩu của máy cũ. Script sao lưu mặc định đọc DB `smartnest`, nên nếu đã chuyển sang DB khác hãy sửa tên nguồn trong script trước lần sao lưu tiếp theo.

> [!WARNING]
> `docker compose down --volumes` xóa cả volume của dự án, bao gồm dữ liệu PostgreSQL. Dùng `docker compose down` khi cần giữ dữ liệu. Không chia sẻ tệp dump, thư mục `work/` hay `.env`.

<a id="xu-ly-loi"></a>
## 6. Xử lý lỗi thường gặp

| Hiện tượng | Cách kiểm tra và khắc phục |
|---|---|
| `Cannot connect to the Docker daemon` | Mở Docker Desktop hoặc khởi động Docker Engine, đợi `docker version` có phần Server rồi chạy lại. |
| Không thấy `compose.yaml` hoặc `scripts/init.mjs` | Kiểm tra thư mục hiện tại bằng `pwd`. Chuyển vào thư mục `SmartHome` vừa clone. |
| Thiếu `DB_PASSWORD`, `API_PASS` hoặc biến bắt buộc khác | Kiểm tra `.env`. Nếu đây là máy mới và bạn chỉ chép mẫu trống, đổi tên bản trống rồi thực hiện lại bước 3. Với DB đã có dữ liệu, khôi phục đúng cấu hình cũ. |
| Docker không cho gắn thư mục khi chạy bước 3 | Kiểm tra quyền chia sẻ thư mục của Docker Desktop hoặc dùng `node scripts/init.mjs` trên máy. |
| `port is already allocated` | Đặt `WEB_PORT=18081` hoặc `MQTT_PORT=18884` trong `.env`, tùy cổng bị trùng. Chạy lại `docker compose up -d --no-build --wait`. Nếu đổi cổng web, mở [localhost:18081](http://localhost:18081). |
| Build dừng khi tải Maven hoặc npm | Kiểm tra kết nối Internet và proxy Docker. Chạy lại `docker compose build backend web broker` trước khi chạy `up`. |
| Đăng nhập báo 401 | Dùng email mẫu và mật khẩu của lần tạo DB đầu tiên. Nếu phiên đã hết hạn, đăng nhập lại. |
| Không thấy công tắc hoặc gặp 403 | Kiểm tra vai trò. `viewer@nest.local` chỉ xem. Mục **Thử sự cố** yêu cầu chủ nhà và `DEMO_MODE=true`. |
| Thiết bị ngoại tuyến, dữ liệu cũ | Xem log `broker` và `simulator`. Trong **Thử sự cố**, chọn **Kết nối lại** hoặc **Mặc định** rồi đợi vài chu kỳ 5 giây. Dữ liệu được đánh dấu cũ sau 15 giây. |
| Thiếu lựa chọn Spring AI | Kiểm tra [sức khỏe llama.cpp](http://127.0.0.1:18084/health), các biến ở mục 4 và `docker compose --profile ai logs --tail 50 inference backend`. Đăng nhập lại sau khi backend khởi động. |

## 7. Kiến trúc và tài liệu dự án

```mermaid
flowchart LR
  UI["Trình duyệt · React và Three.js"] <-->|HTTP / WebSocket| Web[Nginx]
  Web <--> API[Spring Boot]
  API <--> DB[(PostgreSQL)]
  API <--> MQTT[Mosquitto]
  MQTT <--> Sim[Java Simulator]
  MQTT -.-> Board[ESP32]
  API -.-> AI["Spring AI · llama.cpp"]
```

Mặc định web và MQTT chỉ lắng nghe trên máy cục bộ. Dữ liệu chạy thử dùng Java Simulator. Nếu muốn thử LED và cảm biến BME280, xem [hướng dẫn ESP32](firmware/esp32/README.md) trước khi đổi `BOARD_ENABLED`, `MQTT_BIND` hoặc cổng MQTT. Mô hình chưa được nghiệm thu trên bo thật. Không mở trực tiếp dịch vụ demo ra Internet.

| Tài nguyên | Nội dung |
|---|---|
| [Kế hoạch](PLAN.md) · [Checklist](CHECKLIST.md) · [Ma trận nghiệm thu](docs/acceptance.md) | Phạm vi, tiến độ, kết quả và phần chờ phần cứng |
| [Kiến trúc](docs/architecture.md) · [REST và MQTT](contracts/README.md) · [OpenAPI](contracts/openapi.json) | ERD, luồng lệnh, cấu trúc bản tin và API |
| [Backend](backend/) · [Frontend](frontend/) · [Broker](infra/mosquitto/) | Java 21, Spring Boot, Flyway, React, TypeScript, Vite và Mosquitto |
| [Thực nghiệm](evaluation/README.md) · [Kết quả](evaluation/results/) | Bộ câu tiếng Việt, thử lỗi MQTT và đo tải |
| [Báo cáo](docs/report.md) · [Slide PDF](docs/demo/slides.pdf) · [Kịch bản bảo vệ](docs/demo/defense.md) | Hồ sơ và hướng dẫn trình diễn |

<details>
<summary>Phát triển, kiểm thử và đóng gói</summary>

Các bước dưới đây dành cho người sửa mã. Dùng Node.js 24, Chrome và JDK 21 trở lên. Thử trên dữ liệu demo với `DEMO_MODE=true` và `BOARD_ENABLED=false`. Các script tích hợp có thể thay đổi thiết bị, quyền mẫu và nhật ký.

```sh
npm ci --prefix frontend
npm run build --prefix frontend
node scripts/smoke.mjs
node scripts/verify.mjs
node frontend/test/e2e.mjs
node frontend/test/extras.mjs
```

Chạy JUnit từ thư mục gốc bằng Maven Wrapper.

```powershell
# Windows PowerShell
.\backend\mvnw.cmd -f backend/pom.xml test
```

```bash
# macOS / Linux
./backend/mvnw -f backend/pom.xml test
```

`scripts/smoke.mjs` gửi một lệnh thử và xuất lại OpenAPI. Bài kiểm thử trình duyệt lưu video vào `evaluation/results/videos/`. Xem [hướng dẫn thực nghiệm](evaluation/README.md) để tái lập RQ1–RQ3.

**Kiểm thử ngắt broker trên môi trường riêng.** Script này khởi động lại dịch vụ và thao tác với dữ liệu thử. Chỉ chạy nếu cần tái lập các ca MQTT. Bảo đảm tên `smartnestqa` chưa được dùng cho dữ liệu cần giữ. Lệnh dọn cuối xóa cả volume của môi trường tạm này.

```powershell
$env:WEB_PORT = '18083'
$env:MQTT_PORT = '18886'
docker compose -p smartnestqa up -d --no-build --wait web
node scripts/mqtt-tests.mjs
docker compose -p smartnestqa down --volumes
Remove-Item Env:WEB_PORT, Env:MQTT_PORT
```

**Tạo lại hồ sơ.** Chạy `node scripts/report.mjs` để cập nhật báo cáo và [slide HTML](docs/demo/slides.html). Chạy `node frontend/test/slides.mjs` để kiểm tra bố cục, xuất PDF và `node scripts/package.mjs` để tạo ZIP cùng bảng SHA-256. Gói bàn giao không chứa bí mật, dữ liệu PostgreSQL hoặc trọng số mô hình.

</details>
