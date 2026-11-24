package com.example.minibanking.auth;

import java.util.Locale;

import org.springframework.http.HttpStatus;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import com.example.minibanking.account.Account;
import com.example.minibanking.account.AccountNumberGenerator;
import com.example.minibanking.account.AccountRepository;
import com.example.minibanking.auth.dto.RegisterRequest;
import com.example.minibanking.auth.dto.RegisterResponse;

import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class AuthService {
    private final UserRepository userRepository;
    private final AccountNumberGenerator accountNumberGenerator;
    private final AccountRepository accountRepository;
    private final PasswordEncoder passwordEncoder;

    @Transactional
    public RegisterResponse register(RegisterRequest request) {
        String email = request.getEmail().trim().toLowerCase(Locale.ROOT);
        String phone = request.getPhoneNumber().trim();
        String fullName = request.getFullName().trim();

        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email đã được sử dụng");
        }

        if (userRepository.existsByPhoneNumber(phone)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Số điện thoại đã được sử dụng");
        }

        String passwordHash = passwordEncoder.encode(request.getPassword());
        User user = userRepository.save(new User(email, phone, passwordHash, fullName));

        Account account = accountRepository.save(
                new Account(user, accountNumberGenerator.next()));

        return RegisterResponse.builder()
                .userId(user.getId())
                .accountId(account.getId())
                .email(user.getEmail())
                .phoneNumber(user.getPhoneNumber())
                .fullName(user.getFullName())
                .build();
    }

}
