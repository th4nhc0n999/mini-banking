package com.example.minibanking.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter 
@Setter 
@NoArgsConstructor 
public class RegisterRequest {
    @NotBlank 
    @Email 
    private String email;

    @NotBlank
    @Pattern(regexp = "^0[0-9]{9}$", message = "Số điện thoại phải gồm 10 chữ số và bắt đầu bằng 0")
    private String phoneNumber;

    @NotBlank 
    @Size(min = 8)
    private String password;

    @NotBlank 
    private String fullName;
}
