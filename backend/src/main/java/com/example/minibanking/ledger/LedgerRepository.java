package com.example.minibanking.ledger;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class LedgerRepository {
    private final JdbcTemplate jdbc;

    public void recordTransfer(UUID transferId, UUID source, UUID target, long amount) {
        jdbc.update("""
                INSERT INTO ledger_entries (id, transfer_id, account_id, direction, amount)
                VALUES (?, ?, ?, 'DEBIT', ?), (?, ?, ?, 'CREDIT', ?)
                """, UUID.randomUUID(), transferId, source, amount,
                UUID.randomUUID(), transferId, target, amount);
    }

    public void recordTopUp(UUID topUpId, UUID accountId, long amount) {
        jdbc.update("""
                INSERT INTO ledger_entries (id, top_up_id, account_id, direction, amount)
                VALUES (?, ?, ?, 'CREDIT', ?)
                """, UUID.randomUUID(), topUpId, accountId, amount);
    }

    public List<Entry> findByAccount(UUID accountId, int size, long offset) {
        return jdbc.query("""
                SELECT id, transfer_id, top_up_id, direction, amount, created_at
                FROM ledger_entries WHERE account_id = ?
                ORDER BY created_at DESC, id DESC
                LIMIT ? OFFSET ?
                """, (row, index) -> new Entry(row.getObject("id", UUID.class),
                row.getObject("transfer_id", UUID.class), row.getObject("top_up_id", UUID.class),
                row.getString("direction"), row.getLong("amount"), row.getTimestamp("created_at").toInstant()),
                accountId, size, offset);
    }

    public record Entry(UUID id, UUID transferId, UUID topUpId, String direction, long amount, Instant createdAt) {}
}
