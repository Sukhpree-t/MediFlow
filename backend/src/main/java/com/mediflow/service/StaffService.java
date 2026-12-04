package com.mediflow.service;

import com.mediflow.domain.StaffUser;
import com.mediflow.dto.StaffRequestDTO;
import com.mediflow.dto.StaffUserDTO;
import com.mediflow.exception.ResourceNotFoundException;
import com.mediflow.repository.AdmissionRepository;
import com.mediflow.repository.StaffUserRepository;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class StaffService {

    private final StaffUserRepository staffUserRepository;
    private final AdmissionRepository admissionRepository;
    private final PasswordEncoder passwordEncoder;

    public StaffService(StaffUserRepository staffUserRepository,
                        AdmissionRepository admissionRepository,
                        PasswordEncoder passwordEncoder) {
        this.staffUserRepository = staffUserRepository;
        this.admissionRepository = admissionRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional(readOnly = true)
    public List<StaffUserDTO> getAllStaff() {
        return staffUserRepository.findAll(Sort.by(Sort.Direction.ASC, "id"))
                .stream()
                .map(this::toDTO)
                .toList();
    }

    @Transactional
    public StaffUserDTO createStaff(StaffRequestDTO request) {
        String normalizedEmail = request.email().trim().toLowerCase();
        if (staffUserRepository.findByEmailIgnoreCase(normalizedEmail).isPresent()) {
            throw new IllegalStateException("A staff account with email '" + normalizedEmail + "' already exists.");
        }

        if (request.password() == null || request.password().isBlank()) {
            throw new IllegalArgumentException("Password is required when creating a new staff account.");
        }

        String empId = (request.employeeId() != null && !request.employeeId().isBlank())
                ? request.employeeId().trim().toUpperCase()
                : generateNextEmployeeId();

        if (staffUserRepository.findByEmployeeId(empId).isPresent()) {
            throw new IllegalStateException("Employee ID '" + empId + "' is already assigned to another staff member.");
        }

        StaffUser staff = new StaffUser();
        staff.setEmployeeId(empId);
        staff.setFullName(request.fullName().trim());
        staff.setEmail(normalizedEmail);
        staff.setPasswordHash(passwordEncoder.encode(request.password()));
        staff.setRole(request.role());
        staff.setAssignedTerminal(
                request.assignedTerminal() != null && !request.assignedTerminal().isBlank()
                        ? request.assignedTerminal().trim()
                        : null
        );

        return toDTO(staffUserRepository.save(staff));
    }

    @Transactional
    public StaffUserDTO updateStaff(Long id, StaffRequestDTO request) {
        StaffUser staff = staffUserRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Staff member not found with id: " + id));

        String normalizedEmail = request.email().trim().toLowerCase();
        staffUserRepository.findByEmailIgnoreCase(normalizedEmail).ifPresent(existing -> {
            if (!existing.getId().equals(id)) {
                throw new IllegalStateException("Email '" + normalizedEmail + "' is already used by another staff account.");
            }
        });

        if (request.employeeId() != null && !request.employeeId().isBlank()) {
            String empId = request.employeeId().trim().toUpperCase();
            staffUserRepository.findByEmployeeId(empId).ifPresent(existing -> {
                if (!existing.getId().equals(id)) {
                    throw new IllegalStateException("Employee ID '" + empId + "' is already used by another staff account.");
                }
            });
            staff.setEmployeeId(empId);
        }

        staff.setFullName(request.fullName().trim());
        staff.setEmail(normalizedEmail);
        staff.setRole(request.role());
        staff.setAssignedTerminal(
                request.assignedTerminal() != null && !request.assignedTerminal().isBlank()
                        ? request.assignedTerminal().trim()
                        : null
        );

        if (request.password() != null && !request.password().isBlank()) {
            staff.setPasswordHash(passwordEncoder.encode(request.password()));
        }

        return toDTO(staffUserRepository.save(staff));
    }

    @Transactional
    public void deleteStaff(Long id, String currentAdminEmail) {
        StaffUser staff = staffUserRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Staff member not found with id: " + id));

        if (currentAdminEmail != null && staff.getEmail().equalsIgnoreCase(currentAdminEmail.trim())) {
            throw new IllegalArgumentException("You cannot remove your own currently signed-in admin account.");
        }

        if (admissionRepository.existsByAdmittedByStaffId(id)) {
            throw new IllegalStateException("Cannot remove '" + staff.getFullName() + "' because they have historical admission audit records. You may edit their role or terminal instead.");
        }

        staffUserRepository.delete(staff);
    }

    private String generateNextEmployeeId() {
        long next = staffUserRepository.count() + 1;
        String candidate = String.format("EMP-%03d", next);
        while (staffUserRepository.findByEmployeeId(candidate).isPresent()) {
            next++;
            candidate = String.format("EMP-%03d", next);
        }
        return candidate;
    }

    private StaffUserDTO toDTO(StaffUser s) {
        return new StaffUserDTO(
                s.getId(),
                s.getEmployeeId(),
                s.getFullName(),
                s.getEmail(),
                s.getRole().name(),
                s.getAssignedTerminal()
        );
    }
}
