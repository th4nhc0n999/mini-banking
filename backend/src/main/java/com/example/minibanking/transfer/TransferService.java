package com.example.minibanking.transfer;

import java.util.UUID;

import com.example.minibanking.account.Account;
import com.example.minibanking.account.AccountRepository;
import com.example.minibanking.auth.AuthService;
import com.example.minibanking.ledger.LedgerRepository;
import com.example.minibanking.transfer.TransferRepository.Transfer;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class TransferService {
    private final AuthService authService;
    private final AccountRepository accounts;
    private final TransferRepository transfers;
    private final LedgerRepository ledger;

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Result send(String email, UUID sourceId, String targetNumber, long amount, String key) {
        UUID userId = authService.currentUser(email).getId();
        if (!accounts.existsByIdAndUser_Id(sourceId, userId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản nguồn");
        }
        UUID targetId = accounts.findIdByAccountNumber(targetNumber).orElse(null);
        Account source;
        Account target = null;
        // Luôn khóa theo cùng thứ tự, dù chiều chuyển tiền thay đổi.
        if (targetId == null || sourceId.equals(targetId)) {
            source = lock(sourceId);
        } else if (sourceId.compareTo(targetId) < 0) {
            source = lock(sourceId);
            target = lock(targetId);
        } else {
            target = lock(targetId);
            source = lock(sourceId);
        }

        // Kiểm tra sau khi giữ khóa nguồn để các yêu cầu cùng key được xử lý lần lượt.
        Transfer existing = transfers.findByKey(sourceId, key).orElse(null);
        if (existing != null) {
            if (!existing.toAccountId().equals(targetId) || existing.amount() != amount) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Idempotency-Key đã được dùng cho nội dung khác");
            }
            return new Result(existing, false);
        }
        if (targetId == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản đích");
        }
        if (sourceId.equals(targetId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tài khoản nguồn và đích phải khác nhau");
        }
        if (source.getBalance() < amount) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Số dư không đủ");
        }
        if (target.getBalance() > Long.MAX_VALUE - amount) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Số dư đích vượt giới hạn");
        }

        source.debit(amount);
        target.credit(amount);
        Transfer transfer = transfers.insert(sourceId, targetId, amount, key);
        ledger.recordTransfer(transfer.id(), sourceId, targetId, amount);
        return new Result(transfer, true);
    }

    public Transfer get(String email, UUID id) {
        return transfers.findVisibleTo(id, authService.currentUser(email).getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    private Account lock(UUID id) {
        return accounts.findByIdForUpdate(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    public record Result(Transfer transfer, boolean created) {}
}
