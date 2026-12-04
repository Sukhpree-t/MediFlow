package com.mediflow.dto;

import com.mediflow.domain.enums.StaffRole;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record StaffRequestDTO(
        String employeeId,
        @NotBlank String fullName,
        @NotBlank @Email String email,
        String password,
        @NotNull StaffRole role,
        String assignedTerminal
) {}
