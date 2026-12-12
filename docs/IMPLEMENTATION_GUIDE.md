# Lộ trình tự xây Mini Banking

Đây là tài liệu học theo bộ khung ban đầu. Để chạy backend hiện tại và xem hợp đồng API, dùng [quy trình chạy và thử backend](BACKEND_WORKFLOW.md).

Tài liệu này đi theo bộ khung hiện có. Đây là ứng dụng **tiền mô phỏng**, một backend Spring Boot và một frontend React. Các đoạn code dưới đây là mẫu để bạn tự hoàn thiện entity, repository, xử lý lỗi và kiểm thử; chúng chưa phải file Java hoàn chỉnh có thể copy chạy ngay.

## 0. Khởi động và đọc bộ khung

Làm theo `README.md` để chạy PostgreSQL, backend và frontend. Kiểm tra `GET /api/health` trả `{"status":"ok"}`. Flyway sẽ áp dụng `V1__initial_schema.sql` khi backend khởi động. Không sửa V1 sau khi đã dùng database; tạo `V2__...sql` cho thay đổi tiếp theo.

Thư mục Java nên chia theo chức năng:

```text
com.example.minibanking
├── auth/       User, đăng ký, xác thực
├── account/    Account, xem tài khoản và số dư
├── transfer/   Transfer, chuyển tiền
├── ledger/     LedgerEntry, lịch sử biến động
├── common/     Xử lý lỗi và DTO dùng chung
└── config/     Spring Security
```

Trong mỗi chức năng, bắt đầu với `Entity`, `Repository`, `Service`, `Controller`, và các `Request`/`Response` DTO. Controller chỉ nhận request và trả response. Quy tắc nghiệp vụ đặt ở Service; không trả JPA entity trực tiếp ra API.

## 1. User và đăng ký

Tạo `User` map bảng `users`, `UserRepository extends JpaRepository<User, UUID>` với `findByEmailIgnoreCase` và `existsByEmailIgnoreCase`. Tạo DTO:

```java
public record RegisterRequest(
    @NotBlank @Email String email,
    @NotBlank @Size(min = 8) String password,
    @NotBlank String fullName
) {}
```

`AuthService.register` nên: chuẩn hóa email thành chữ thường, kiểm tra trùng, băm mật khẩu qua `PasswordEncoder`, tạo user và account trong cùng transaction, rồi trả thông tin công khai của user/account. Đừng trả `password_hash`. Tạo số tài khoản duy nhất bằng cơ chế có kiểm tra unique constraint của database; nếu trùng thì sinh lại. Có thể dùng `UUID.randomUUID()` cho ID.

Khung service để bạn tự hoàn thiện:

```java
@Transactional
public RegisterResponse register(RegisterRequest request) {
    String email = request.email().trim().toLowerCase(Locale.ROOT);
    if (users.existsByEmailIgnoreCase(email)) throw new EmailAlreadyUsedException();
    User user = users.save(new User(email, passwordEncoder.encode(request.password()),
                                    request.fullName().trim()));
    Account account = accounts.save(new Account(user, accountNumberGenerator.next(), 0L));
    return new RegisterResponse(user.getId(), account.getId());
}
```

Đây là code minh họa: constructor, exception và `accountNumberGenerator` là các phần bạn cần tạo. Unique constraint trong DB vẫn phải được xử lý vì hai request đăng ký có thể chạy đồng thời.

API:

| Method | Path | Kết quả |
|---|---|---|
| `POST` | `/api/auth/register` | `201`, user và account mới |
| `GET` | `/api/auth/me` | `200`, user đang đăng nhập; `401` nếu chưa đăng nhập |

## 2. Đăng nhập bằng session

Với project này, dùng Spring Security session cookie. Tạo `UserDetailsService` đọc user theo email và `PasswordEncoder` bean. Trong `SecurityConfig`, cho phép `/api/health`, `/api/csrf`, `/api/auth/register`, `/api/auth/login`; các API còn lại yêu cầu đăng nhập. Cấu hình form login của Spring Security với `loginProcessingUrl("/api/auth/login")`, success handler trả `200`, failure handler trả `401`; logout ở `/api/auth/logout`. Login request dùng `application/x-www-form-urlencoded` với hai field `username` (email) và `password`. Endpoint login này do Spring Security xử lý, không cần viết controller.

Giữ CSRF protection bật. Tạo `GET /api/csrf` trả token từ tham số `CsrfToken`. Frontend gọi endpoint này trước `POST` đầu tiên và gửi token bằng header `X-CSRF-TOKEN` cho register, login, logout, transfer. Sau login/logout, lấy token mới. Dùng đường dẫn `/api/...` qua Vite proxy để session cookie hoạt động cùng origin trong lúc phát triển.

Ví dụ controller lấy token từ request attribute:

```java
@GetMapping("/api/csrf")
public Map<String, String> csrf(HttpServletRequest request) {
    CsrfToken token = (CsrfToken) request.getAttribute(CsrfToken.class.getName());
    return Map.of("token", token.getToken());
}
```

Ví dụ frontend:

```ts
const { token } = await fetch('/api/csrf').then(r => r.json())
await fetch('/api/auth/login', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/x-www-form-urlencoded',
    'X-CSRF-TOKEN': token,
  },
  body: new URLSearchParams({ username: email, password }),
})
```

## 3. Account và quyền sở hữu

Tạo `Account` map bảng `accounts` và `AccountRepository`. Đọc user ID từ principal/session, không nhận user ID tùy ý từ frontend. Khi lấy một account theo ID, kiểm tra `account.user.id` thuộc user hiện tại; nếu không, trả `404` hoặc `403` nhất quán.

| Method | Path | Kết quả |
|---|---|---|
| `GET` | `/api/accounts` | Các account của user hiện tại |
| `GET` | `/api/accounts/{id}` | Số tài khoản, số dư, loại tiền |

Số tiền trong schema là `BIGINT` theo đơn vị đồng VND. Java dùng `long`/`Long`, API nhận số nguyên dương. Không dùng `float` hoặc `double`.

## 4. Chuyển tiền

DTO đề xuất:

```java
public record TransferRequest(
    @NotNull UUID fromAccountId,
    @NotBlank String toAccountNumber,
    @NotNull @Positive Long amount
) {}
```

`POST /api/transfers` nhận thêm header `Idempotency-Key` (mỗi lần bấm gửi mới tạo một UUID mới; nếu retry cùng giao dịch thì dùng lại key). Response nên có `transferId`, `amount`, `fromAccountId`, `toAccountId`, `createdAt`. `GET /api/transfers/{id}` chỉ cho người sở hữu tài khoản nguồn hoặc đích xem.

Trong `AccountRepository`, tạo phương thức khóa một account:

```java
@Lock(LockModeType.PESSIMISTIC_WRITE)
@Query("select a from Account a where a.id = :id")
Optional<Account> findByIdForUpdate(@Param("id") UUID id);
```

Khung xử lý phần quan trọng nhất (các hàm phụ do bạn viết):

```java
@Transactional
public TransferResponse transfer(UUID currentUserId, TransferRequest request, String key) {
    // Kiểm tra key cũ và nội dung request trước khi tạo giao dịch mới.
    UUID targetId = accounts.findIdByAccountNumber(request.toAccountNumber()).orElseThrow();
    if (request.fromAccountId().equals(targetId)) throw new SameAccountException();

    // Tra ID trước; luôn khóa hai entity theo cùng thứ tự ID.
    List<UUID> ids = Stream.of(request.fromAccountId(), targetId).sorted().toList();
    Account first = accounts.findByIdForUpdate(ids.get(0)).orElseThrow();
    Account second = accounts.findByIdForUpdate(ids.get(1)).orElseThrow();
    Account source = first.getId().equals(request.fromAccountId()) ? first : second;
    Account target = first.getId().equals(targetId) ? first : second;
    requireOwner(source, currentUserId);
    requireSameCurrency(source, target);

    if (source.getBalance() < request.amount()) throw new InsufficientFundsException();
    source.setBalance(source.getBalance() - request.amount());
    target.setBalance(Math.addExact(target.getBalance(), request.amount()));
    Transfer saved = transfers.save(new Transfer(source, target, request.amount(), key));
    entries.save(new LedgerEntry(saved, source, "DEBIT", request.amount()));
    entries.save(new LedgerEntry(saved, target, "CREDIT", request.amount()));
    return TransferResponse.from(saved);
}
```

Mẫu trên chỉ diễn tả luồng; bổ sung validation, mapping entity và xử lý lỗi. `findIdByAccountNumber` nên là query chỉ lấy UUID, để account chưa được nạp vào JPA persistence context trước khi khóa. Chỉ dùng **số dư từ entity trả về sau khi khóa**.

Luồng trong `TransferService.transfer`, gắn `@Transactional` ở public method do Spring quản lý:

```text
1. Kiểm tra request và Idempotency-Key.
2. Tìm transfer cũ theo (from_account_id, idempotency_key).
   Nếu có: so sánh người nhận và số tiền; cùng nội dung thì trả kết quả cũ,
   khác nội dung thì trả 409.
3. Tìm tài khoản nguồn theo ID, tài khoản đích theo số tài khoản.
4. Kiểm tra nguồn thuộc user hiện tại, khác đích và cùng currency.
5. Khóa hai account theo thứ tự UUID cố định để giảm nguy cơ deadlock.
6. Kiểm tra số dư; thiếu tiền thì trả lỗi nghiệp vụ.
7. Trừ nguồn, cộng đích; kiểm tra cộng không tràn số long.
8. Lưu Transfer và đúng hai LedgerEntry: DEBIT nguồn, CREDIT đích.
9. Commit; bất kỳ lỗi nào phải rollback toàn bộ.
```

Unique constraint `uq_transfer_idempotency` trong V1 là lớp bảo vệ cuối khi hai request cùng key chạy đồng thời. Việc `find` trước rồi `insert` vẫn có race: một request có thể đụng unique constraint. Xử lý lỗi đó **sau khi transaction thất bại**, đọc transfer đã commit và trả kết quả cũ nếu nội dung trùng. Không bắt lỗi database rồi tiếp tục truy vấn ngay trong transaction đang bị rollback.

Ví dụ gửi request:

```http
POST /api/transfers
Idempotency-Key: 2f2ac2e6-5ba5-4df4-b85b-d2e7f6114f45
Content-Type: application/json
X-CSRF-TOKEN: <token>

{"fromAccountId":"...","toAccountNumber":"10000002","amount":50000}
```

## 5. Ledger và lịch sử

`GET /api/accounts/{id}/entries?page=0&size=20` trả các `ledger_entries` của account thuộc user hiện tại, sắp xếp `created_at DESC`. Trả `direction`, `amount`, `transferId`, `createdAt`. Có thể thêm `GET /api/transfers/{id}` để hiện chi tiết giao dịch. Nên phân trang ngay từ đầu.

V1 chỉ cho ledger entry gắn với transfer. Vì thế **chưa có đường nạp tiền mô phỏng hợp lệ**. Sau khi chuyển tiền và lịch sử ổn, tạo V2 cho `demo_top_ups` và cho ledger entry gắn với top-up hoặc transfer (ràng buộc đúng một nguồn). Viết `POST /api/demo/top-ups` chỉ dùng môi trường local/demo; thao tác nạp cũng phải cập nhật balance và ghi CREDIT trong cùng transaction. Không chỉ sửa balance bằng SQL thủ công.

V2 có thể bắt đầu như sau:

```sql
CREATE TABLE demo_top_ups (
    id UUID PRIMARY KEY,
    account_id UUID NOT NULL REFERENCES accounts(id),
    amount BIGINT NOT NULL CHECK (amount > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE ledger_entries ADD COLUMN top_up_id UUID REFERENCES demo_top_ups(id);
ALTER TABLE ledger_entries ALTER COLUMN transfer_id DROP NOT NULL;
ALTER TABLE ledger_entries ADD CONSTRAINT chk_one_entry_source
    CHECK ((transfer_id IS NOT NULL) <> (top_up_id IS NOT NULL));
CREATE UNIQUE INDEX uq_ledger_top_up ON ledger_entries(top_up_id)
    WHERE top_up_id IS NOT NULL;
```

## 6. Lỗi API

Tạo `@RestControllerAdvice` để trả lỗi nhất quán:

```json
{"code":"INSUFFICIENT_FUNDS","message":"Số dư không đủ"}
```

Các tình huống cần phân biệt: `400` dữ liệu không hợp lệ, `401` chưa đăng nhập, `403` không có quyền, `404` account/transfer không tồn tại, `409` email hoặc idempotency key xung đột, `422` thiếu số dư. Không lộ stack trace hay password hash ra response.

## 7. Kiểm thử theo từng bước

1. Đăng ký tạo đúng một user và một account; email trùng bị từ chối.
2. Mật khẩu trong DB là hash; login đúng/sai cho kết quả phù hợp.
3. User A không đọc được account hoặc lịch sử của user B.
4. Chuyển 50.000 đồng: nguồn giảm 50.000, đích tăng 50.000, có đúng hai ledger entry.
5. Thiếu tiền: balance, transfer và ledger đều không đổi.
6. Gửi lại cùng idempotency key: chỉ có một transfer; cùng key nhưng nội dung khác trả `409`.
7. Hai request đồng thời từ một account không thể làm balance âm.

Dùng PostgreSQL thật cho kiểm thử chuyển tiền đồng thời. `mvn test` hiện chạy nhưng project chưa có test case; bạn sẽ thêm các test trên khi triển khai nghiệp vụ.

## 8. Giao diện và hoàn tất

Làm theo thứ tự: đăng ký/đăng nhập → dashboard số dư → form chuyển tiền → kết quả chuyển tiền → lịch sử. Với form chuyển tiền, vô hiệu nút gửi khi đang chờ phản hồi và giữ nguyên idempotency key khi retry cùng yêu cầu. Backend vẫn phải tự chống gửi trùng và kiểm tra quyền.

Project hoàn thành khi bạn có thể tạo hai user, nạp tiền mô phỏng, chuyển tiền giữa họ, xem lịch sử khớp số dư, và toàn bộ các ca kiểm thử ở mục 7 đều đạt.

## Tài liệu chính thức hữu ích

- Spring Security form login: https://docs.spring.io/spring-security/reference/servlet/authentication/passwords/form.html
- Spring Security CSRF: https://docs.spring.io/spring-security/reference/servlet/exploits/csrf.html
- Spring Data JPA locking: https://docs.spring.io/spring-data/jpa/reference/jpa/locking.html
- Spring transaction: https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/annotations.html
