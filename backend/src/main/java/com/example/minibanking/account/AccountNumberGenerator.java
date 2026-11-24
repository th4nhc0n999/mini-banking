package com.example.minibanking.account;

import org.springframework.stereotype.Component;
import org.springframework.jdbc.core.JdbcTemplate;
import lombok.RequiredArgsConstructor;

@Component 
@RequiredArgsConstructor 
public class AccountNumberGenerator {
    private final JdbcTemplate jdbcTemplate;

    public String next() {
        Long number = jdbcTemplate.queryForObject(
            "SELECT nextval('account_number_seq')", Long.class
        );
        return String.valueOf(number);
    }
}
