# Mini Banking

Mini Banking dùng tiền mô phỏng với backend Spring Boot 3.5, Java 17, PostgreSQL và giao diện React + TypeScript.

Xem [quy trình chạy và thử backend bằng Postman](docs/BACKEND_WORKFLOW.md). [Lộ trình tự viết ban đầu](docs/IMPLEMENTATION_GUIDE.md) là tài liệu học kèm các ví dụ.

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
mvn spring-boot:run "-Dspring-boot.run.profiles=demo"
```

Terminal thứ ba:

```powershell
cd frontend
npm install
npm run dev
```

Mở URL Vite hiển thị trong terminal (thường là `http://localhost:5173`). Đăng ký, đăng nhập, mở tài khoản, nạp tiền demo, chuyển tiền nội bộ và xem lịch sử ngay trong giao diện. Để thử chuyển tiền, mở thêm tài khoản hoặc đăng ký người nhận, lưu số tài khoản nhận rồi chọn tài khoản nguồn có đủ số dư. Profile `demo` bật endpoint nạp tiền mô phỏng. Có thể kiểm tra backend riêng tại `http://localhost:8080/api/health`.

Hãy bật Docker Desktop trước khi chạy `docker compose`. Giá trị database mặc định trong `compose.yaml` và `application.yml` chỉ dành cho local. Để thay đổi, sao chép `.env.example` thành `.env` cho Docker và đặt `DB_URL`, `DB_USER`, `DB_PASSWORD` tương ứng cho backend.

## Cấu trúc

```text
backend/src/main/java/com/example/minibanking/
  config/     Cấu hình bảo mật
  health/     API kiểm tra kết nối
  auth/       Đăng ký và định danh người dùng
  account/    Tài khoản, số dư và nạp tiền mô phỏng
  transfer/   Chuyển tiền và xem chi tiết giao dịch
  ledger/     Lưu và đọc bút toán
backend/src/main/resources/db/migration/
  Migration V1–V5
frontend/src/
  App.tsx     Giao diện đăng nhập và tài khoản
  api.ts      Gọi backend, xử lý CSRF và session
```

Flyway áp dụng migration V1–V5 khi backend khởi động. JPA dùng `ddl-auto: validate` để kiểm tra schema. Vite proxy đường dẫn `/api` sang backend khi phát triển frontend.

Số tiền dùng `BIGINT` theo đơn vị đồng VND; không dùng `float`/`double` để tính tiền.
