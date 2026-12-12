package com.example.minibanking.account;

import java.security.Principal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import com.example.minibanking.auth.AuthService;
import com.example.minibanking.ledger.LedgerRepository;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/accounts")
@RequiredArgsConstructor
public class AccountController {
    private final AuthService authService;
    private final AccountRepository accounts;
    private final AccountNumberGenerator numbers;
    private final LedgerRepository ledger;

    @GetMapping
    public List<AccountView> list(Principal principal) {
        return accounts.findByUser_Id(authService.currentUser(principal.getName()).getId())
                .stream().map(AccountView::from).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public AccountView open(Principal principal) {
        return AccountView.from(accounts.save(new Account(
                authService.currentUser(principal.getName()), numbers.next())));
    }

    @GetMapping("/{id}")
    public AccountView get(@PathVariable UUID id, Principal principal) {
        return AccountView.from(requireOwned(id, principal));
    }

    @GetMapping("/{id}/entries")
    public List<LedgerRepository.Entry> entries(@PathVariable UUID id, Principal principal,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        requireOwned(id, principal);
        return ledger.findByAccount(id, size, (long) page * size);
    }

    private Account requireOwned(UUID id, Principal principal) {
        UUID userId = authService.currentUser(principal.getName()).getId();
        return accounts.findByIdAndUser_Id(id, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    public record AccountView(UUID id, String accountNumber, long balance, String currency, Instant createdAt) {
        static AccountView from(Account account) {
            return new AccountView(account.getId(), account.getAccountNumber(),
                    account.getBalance(), account.getCurrency(), account.getCreatedAt());
        }
    }
}
