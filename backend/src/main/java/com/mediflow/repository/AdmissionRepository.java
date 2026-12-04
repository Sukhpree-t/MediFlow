package com.mediflow.repository;

import com.mediflow.domain.Admission;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface AdmissionRepository extends JpaRepository<Admission, Long> {

    @Query("SELECT a FROM Admission a WHERE a.bed.id = :bedId AND a.dischargedAt IS NULL ORDER BY a.admittedAt DESC, a.id DESC")
    List<Admission> findAllActiveByBedId(Long bedId);

    default Optional<Admission> findActiveByBedId(Long bedId) {
        return findAllActiveByBedId(bedId).stream().findFirst();
    }

    @Query("SELECT a FROM Admission a WHERE a.patient.id = :patientId AND a.dischargedAt IS NULL ORDER BY a.admittedAt DESC, a.id DESC")
    List<Admission> findAllActiveByPatientId(Long patientId);

    default Optional<Admission> findActiveByPatientId(Long patientId) {
        return findAllActiveByPatientId(patientId).stream().findFirst();
    }

    boolean existsByPatientId(Long patientId);

    boolean existsByAdmittedByStaffId(Long admittedByStaffId);
}
