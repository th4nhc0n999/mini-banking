package com.example.minibanking.auth.dto;

import java.util.UUID;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

@Getter 
@AllArgsConstructor 
@Builder 
public class RegisterResponse {
    private UUID userId;
    private UUID accountId;
    private String email;
    private String phoneNumber;
    private String fullName;
}
