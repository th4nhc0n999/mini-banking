package com.example.minibanking.transfer;

import java.security.Principal;
import java.util.UUID;

import com.example.minibanking.transfer.TransferRepository.Transfer;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/transfers")
@RequiredArgsConstructor
public class TransferController {
    private final TransferService transfers;

    @PostMapping
    public ResponseEntity<Transfer> send(Principal principal,
            @RequestHeader("Idempotency-Key") @Pattern(regexp = "[A-Za-z0-9._-]{1,100}") String key,
            @Valid @RequestBody TransferRequest request) {
        TransferService.Result result = transfers.send(principal.getName(), request.fromAccountId(),
                request.toAccountNumber(), request.amount(), key);
        return ResponseEntity.status(result.created() ? HttpStatus.CREATED : HttpStatus.OK)
                .body(result.transfer());
    }

    @GetMapping("/{id}")
    public Transfer get(Principal principal, @PathVariable UUID id) {
        return transfers.get(principal.getName(), id);
    }

    public record TransferRequest(@NotNull UUID fromAccountId,
            @NotBlank @Size(max = 30) String toAccountNumber, @NotNull @Positive Long amount) {}
}
