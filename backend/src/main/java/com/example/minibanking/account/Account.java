package com.example.minibanking.account;

import java.time.Instant;
import java.util.UUID;

import org.hibernate.annotations.CreationTimestamp;

import com.example.minibanking.auth.User;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;

@Entity 
@Table(name = "accounts")
@Getter 
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@RequiredArgsConstructor 
public class Account {
    @Id 
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @NonNull 
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private  User user;

    @NonNull 
    @Column(name = "account_number", nullable = false, unique = true, length = 30)
    private String accountNumber;

    @Column(nullable = false)
    private long balance = 0L;

    @Column(nullable = false, length = 3)
    private String currency = "VND";

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public void debit(long amount) {
        if (amount <= 0 || amount > balance) {
            throw new IllegalArgumentException("Invalid debit amount");
        }
        balance -= amount;
    }

    public void credit(long amount) {
        if (amount <= 0) {
            throw new IllegalArgumentException("Invalid credit amount");
        }
        balance = Math.addExact(balance, amount);
    }
}
