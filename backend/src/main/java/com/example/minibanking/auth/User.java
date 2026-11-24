package com.example.minibanking.auth;

import java.util.UUID;

import org.hibernate.annotations.CreationTimestamp;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;

import java.time.Instant;

@Entity
@Table(name = "users")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@RequiredArgsConstructor 
@Getter
public class User {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @NonNull 
    @Column(nullable = false, unique = true, length = 255)
    private String email;

    @NonNull
    @Column(name = "phone_number", nullable = false, unique = true, length = 10)
    private String phoneNumber;

    @NonNull 
    @Column(name = "password_hash", nullable = false, length = 255)
    private String passwordHash;

    @NonNull 
    @Column(name = "full_name", nullable = false, length = 150)
    private String fullName;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
}
