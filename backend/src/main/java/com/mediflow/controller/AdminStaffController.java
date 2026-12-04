package com.mediflow.controller;

import com.mediflow.dto.StaffRequestDTO;
import com.mediflow.dto.StaffUserDTO;
import com.mediflow.service.StaffService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/staff")
public class AdminStaffController {

    private final StaffService staffService;

    public AdminStaffController(StaffService staffService) {
        this.staffService = staffService;
    }

    @GetMapping
    public ResponseEntity<List<StaffUserDTO>> listStaff() {
        return ResponseEntity.ok(staffService.getAllStaff());
    }

    @PostMapping
    public ResponseEntity<StaffUserDTO> createStaff(@Valid @RequestBody StaffRequestDTO request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(staffService.createStaff(request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<StaffUserDTO> updateStaff(
            @PathVariable Long id,
            @Valid @RequestBody StaffRequestDTO request) {
        return ResponseEntity.ok(staffService.updateStaff(id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteStaff(@PathVariable Long id, Authentication authentication) {
        String currentEmail = authentication != null ? authentication.getName() : null;
        staffService.deleteStaff(id, currentEmail);
        return ResponseEntity.noContent().build();
    }
}
