# Mini Banking

Bộ khung project cá nhân dùng tiền mô phỏng. Backend là Spring Boot 3.5 + Java 17, frontend là React + TypeScript + Vite, database là PostgreSQL. Chưa có API nghiệp vụ hoặc luồng đăng nhập; bạn sẽ tự xây dựng các phần đó.

Lộ trình cùng mẫu API và code: [docs/IMPLEMENTATION_GUIDE.md](docs/IMPLEMENTATION_GUIDE.md).

## Yêu cầu

- Java 17+, Maven 3.6+, Node.js 20.19+ và npm
- Docker Desktop hoặc một PostgreSQL local

Docker PostgreSQL dùng cổng `5433` trên máy để tránh xung đột với PostgreSQL local ở cổng `5432`.

## Chạy local

Tại thư mục gốc:

```powershell
docker compose up -d db
```

Terminal thứ hai:

```powershell
cd backend
mvn spring-boot:run
```

Terminal thứ ba:

```powershell
cd frontend
npm install
npm run dev
```

Mở URL Vite hiển thị trong terminal (thường là `http://localhost:5173`). Trang đầu sẽ báo `API đã kết nối` khi backend và database chạy. Có thể kiểm tra trực tiếp `http://localhost:8080/api/health`.

Hãy bật Docker Desktop trước khi chạy `docker compose`. Giá trị database mặc định trong `compose.yaml` và `application.yml` chỉ dành cho local. Để thay đổi, sao chép `.env.example` thành `.env` cho Docker và đặt `DB_URL`, `DB_USER`, `DB_PASSWORD` tương ứng cho backend.

## Cấu trúc

```text
backend/src/main/java/com/example/minibanking/
  config/     Cấu hình bảo mật
  health/     API kiểm tra kết nối
backend/src/main/resources/db/migration/
  V1__initial_schema.sql
frontend/src/
  App.tsx     Trang khởi đầu
```

Flyway tạo bốn bảng `users`, `accounts`, `transfers`, `ledger_entries` khi backend khởi động. JPA đặt `ddl-auto: validate` để schema chỉ thay đổi qua migration. Mỗi thay đổi tiếp theo nên có file `V2__...sql`, `V3__...sql`.

`SecurityConfig` hiện chỉ mở `/api/health`; các API khác bị chặn cho đến khi bạn triển khai xác thực và phân quyền. Vite proxy `/api` sang backend, nên frontend gọi API bằng đường dẫn tương đối.

## Thứ tự tự triển khai

1. Tạo entity/repository/service/controller cho user và account.
2. Làm đăng ký/đăng nhập, băm mật khẩu, bảo vệ API theo người dùng.
3. Làm chuyển tiền trong một transaction: khóa hai account theo thứ tự ID cố định, kiểm tra số dư, cập nhật số dư, tạo transfer và hai ledger entry.
4. Dùng `idempotency_key` để yêu cầu gửi lại không chuyển tiền lần hai.
5. Viết kiểm thử cho thiếu tiền, gửi trùng và hai yêu cầu chuyển đồng thời.
6. Xây giao diện đăng nhập, số dư, chuyển tiền và lịch sử.

Số tiền dùng `BIGINT` theo đơn vị đồng VND; không dùng `float`/`double` để tính tiền.
