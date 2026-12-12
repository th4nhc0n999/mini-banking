package com.example.minibanking.transfer;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class TransferRepository {
    private static final RowMapper<Transfer> MAPPER = (row, index) -> new Transfer(
            row.getObject("id", UUID.class), row.getObject("from_account_id", UUID.class),
            row.getObject("to_account_id", UUID.class), row.getLong("amount"),
            row.getTimestamp("created_at").toInstant());

    private final JdbcClient jdbc;

    public Transfer insert(UUID source, UUID target, long amount, String key) {
        return jdbc.sql("""
                INSERT INTO transfers (id, from_account_id, to_account_id, amount, idempotency_key)
                VALUES (?, ?, ?, ?, ?)
                RETURNING id, from_account_id, to_account_id, amount, created_at
                """).params(UUID.randomUUID(), source, target, amount, key).query(MAPPER).single();
    }

    public Optional<Transfer> findByKey(UUID source, String key) {
        return jdbc.sql("""
                SELECT id, from_account_id, to_account_id, amount, created_at
                FROM transfers WHERE from_account_id = ? AND idempotency_key = ?
                """).params(source, key).query(MAPPER).optional();
    }

    public Optional<Transfer> findVisibleTo(UUID id, UUID userId) {
        return jdbc.sql("""
                SELECT t.id, t.from_account_id, t.to_account_id, t.amount, t.created_at
                FROM transfers t
                JOIN accounts source ON source.id = t.from_account_id
                JOIN accounts target ON target.id = t.to_account_id
                WHERE t.id = ? AND (source.user_id = ? OR target.user_id = ?)
                """).params(id, userId, userId).query(MAPPER).optional();
    }

    public record Transfer(UUID id, UUID fromAccountId, UUID toAccountId, long amount, Instant createdAt) {}
}
