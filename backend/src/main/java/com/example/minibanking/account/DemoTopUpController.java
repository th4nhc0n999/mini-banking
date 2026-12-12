package com.example.minibanking.account;

import java.security.Principal;
import java.util.UUID;

import com.example.minibanking.auth.AuthService;
import com.example.minibanking.ledger.LedgerRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@Profile("demo")
@RestController
@RequestMapping("/api/demo/top-ups")
@RequiredArgsConstructor
public class DemoTopUpController {
    private final AuthService authService;
    private final AccountRepository accounts;
    private final JdbcTemplate jdbc;
    private final LedgerRepository ledger;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public TopUpResponse topUp(Principal principal, @Valid @RequestBody TopUpRequest request) {
        UUID userId = authService.currentUser(principal.getName()).getId();
        Account account = accounts.findByIdForUpdate(request.accountId())
                .filter(found -> found.getUser().getId().equals(userId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (account.getBalance() > Long.MAX_VALUE - request.amount()) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Số dư vượt giới hạn");
        }
        account.credit(request.amount());
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO demo_top_ups (id, account_id, amount) VALUES (?, ?, ?)",
                id, account.getId(), request.amount());
        ledger.recordTopUp(id, account.getId(), request.amount());
        return new TopUpResponse(id, account.getId(), request.amount(), account.getBalance());
    }

    public record TopUpRequest(@NotNull UUID accountId, @NotNull @Positive @Max(10_000_000) Long amount) {}
    public record TopUpResponse(UUID id, UUID accountId, long amount, long balance) {}
}
