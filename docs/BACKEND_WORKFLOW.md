# Chạy và thử backend Mini Banking

## 1. Khởi động

Bật Docker Desktop. Từ thư mục gốc chạy:

```powershell
docker compose up -d --wait db
cd backend
mvn spring-boot:run "-Dspring-boot.run.profiles=demo"
```

Backend nghe ở `http://localhost:8080`. PostgreSQL mặc định ở `localhost:5433/minibanking`. Flyway áp dụng V1–V5 trên database mới và áp dụng V5 nếu database đã ở V4. Nếu dùng PostgreSQL riêng, đặt `DB_URL`, `DB_USER`, `DB_PASSWORD` trước khi chạy Maven.

Profile `demo` bật API nạp tiền mô phỏng cho tài khoản của chính người đăng nhập, tối đa 10.000.000 đồng mỗi yêu cầu. Chạy `mvn spring-boot:run` để khởi động với cấu hình thông thường.

## 2. Danh sách API

| Method | Path | Kết quả |
|---|---|---|
| GET | `/api/health` | 200 và trạng thái backend |
| GET | `/api/csrf` | 200 và CSRF token |
| POST | `/api/auth/register` | 201, tạo user và một tài khoản mặc định |
| POST | `/api/auth/login` | 200, thiết lập session |
| GET | `/api/auth/me` | 200 và email của phiên hiện tại |
| POST | `/api/auth/logout` | 204, kết thúc session |
| GET | `/api/accounts` | 200, danh sách tài khoản của mình |
| POST | `/api/accounts` | 201, mở thêm tài khoản VND có số dư 0, body để trống |
| GET | `/api/accounts/{id}` | 200, thông tin và số dư tài khoản của mình |
| GET | `/api/accounts/{id}/entries?page=0&size=20` | 200, bút toán mới nhất trước, tối đa 100 dòng mỗi trang |
| POST | `/api/demo/top-ups` | 201, nạp tiền mô phỏng trong profile demo |
| POST | `/api/transfers` | 201 khi tạo mới, 200 khi gửi lại cùng nội dung và key |
| GET | `/api/transfers/{id}` | 200 cho chủ tài khoản nguồn hoặc đích |

## 3. Thử luồng chính bằng Postman

1. Gọi `GET /api/health`. Tạo hai user A và B qua `POST /api/auth/register`. Trước khi gửi POST, gọi `GET /api/csrf` rồi đặt token vào header `X-CSRF-TOKEN`. Giữ cookie phiên trong Postman và dùng cùng host `localhost` cho mọi request.

   Body JSON mẫu cho A, dùng email và số điện thoại khác cho B:

   ```json
   {
     "email": "an@example.test",
     "phoneNumber": "0912345678",
     "password": "DemoBank@123",
     "fullName": "Nguyen Van An"
   }
   ```

2. Đăng nhập B qua `POST /api/auth/login`. Trong Postman chọn **Body → x-www-form-urlencoded**, gửi `username` là email và `password` là mật khẩu. Kèm CSRF token. Gọi `GET /api/accounts` và lưu `accountNumber` của B. Đăng xuất B rồi đăng nhập A. Gọi `GET /api/csrf` sau mỗi lần đăng nhập hoặc đăng xuất để lấy token mới trước POST kế tiếp. Gọi `GET /api/auth/me` để xác nhận đang ở phiên A.

3. Gọi `GET /api/accounts` bằng phiên A và lưu UUID trong trường `id`. Nạp 100.000 đồng qua `POST /api/demo/top-ups` với body JSON `{"accountId":"UUID_CUA_A","amount":100000}`.

4. Gọi `POST /api/transfers` với header `Idempotency-Key: demo-transfer-001`, CSRF token và body:

   ```json
   {
     "fromAccountId": "UUID_CUA_A",
     "toAccountNumber": "SO_TAI_KHOAN_CUA_B",
     "amount": 30000
   }
   ```

   Dùng key mới cho mỗi lệnh chuyển tiền mới. Nếu gửi lại đúng request, giữ nguyên key. Gửi lại cùng body và key phải trả 200 với cùng ID giao dịch. Đổi số tiền và giữ key đã dùng phải trả 409. Chuyển quá số dư bằng key mới phải trả 422.

5. Xem tài khoản và lịch sử của A. Với tài khoản mới, A còn 70.000 đồng và có một bút toán `CREDIT` 100.000 cùng một bút toán `DEBIT` 30.000. Đăng nhập B để kiểm tra số dư 30.000 và bút toán `CREDIT` tương ứng. Dùng phiên B để đọc tài khoản hoặc lịch sử của A sẽ nhận 404.

6. Gửi `POST /api/auth/logout` cùng CSRF token mới nhất. `GET /api/auth/me` sau đó trả 401. Nếu request POST trả 403, kiểm tra token và cookie có cùng phiên không. Tiền được tính theo số nguyên đồng VND.

## 4. Thứ tự đọc code hoặc nối frontend

1. Đọc `AuthController`, `AuthService`, `DatabaseUserDetailsService` và `SecurityConfig` để theo dõi đăng ký, băm mật khẩu và session.
2. Đọc `AccountController` và `AccountRepository` để hiểu cách xác định tài khoản thuộc ai.
3. Đọc `TransferController` rồi `TransferService`. Service khóa hai dòng tài khoản theo thứ tự ID và kiểm tra key sau khi có khóa. Cập nhật số dư, dòng chuyển tiền và hai bút toán cùng nằm trong một transaction.
4. Đọc `LedgerRepository` và migration V5 để theo dõi lịch sử nạp/chuyển.
5. Nối frontend qua các đường dẫn tương đối `/api/...` với Vite proxy. Làm màn hình đăng nhập và số dư trước, rồi đến chuyển tiền, kết quả và lịch sử. Frontend gửi lại cùng key nếu thử lại cùng giao dịch.
