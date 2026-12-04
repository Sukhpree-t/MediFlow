package com.mediflow.service;

import com.mediflow.domain.Patient;
import com.mediflow.domain.enums.PatientStatus;
import com.mediflow.dto.PatientDTO;
import com.mediflow.dto.TriageRequestDTO;
import com.mediflow.exception.ResourceNotFoundException;
import com.mediflow.repository.AdmissionRepository;
import com.mediflow.repository.PatientRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class TriageService {

    private final PatientRepository patientRepository;
    private final AdmissionRepository admissionRepository;

    public TriageService(PatientRepository patientRepository, AdmissionRepository admissionRepository) {
        this.patientRepository = patientRepository;
        this.admissionRepository = admissionRepository;
    }

    @Transactional(readOnly = true)
    public List<PatientDTO> getWaitingQueue() {
        return patientRepository.findByStatusOrderByAcuityLevelAscArrivalTimeAsc(PatientStatus.WAITING)
                .stream()
                .map(PatientDTO::from)
                .toList();
    }

    @Transactional
    public PatientDTO createTriageIntake(TriageRequestDTO request) {
        Patient patient = new Patient();
        String code = "PAT-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        patient.setPatientCode(code);
        patient.setFullName(request.fullName());
        patient.setAge(request.age());
        patient.setGender(request.gender());
        patient.setChiefComplaint(request.chiefComplaint());
        patient.setVitalsSummary(request.vitalsSummary());
        patient.setAcuityLevel(request.acuityLevel());
        patient.setRecommendedWard(request.recommendedWard());
        patient.setStatus(PatientStatus.WAITING);
        patient.setArrivalTime(OffsetDateTime.now());

        Patient saved = patientRepository.save(patient);
        return PatientDTO.from(saved);
    }

    @Transactional
    public void removeTriagePatient(Long id) {
        Patient patient = patientRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Patient not found with id: " + id));

        if (patient.getStatus() == PatientStatus.ADMITTED) {
            throw new IllegalStateException("Cannot remove an actively admitted patient. Discharge them from the ward first.");
        }

        if (admissionRepository.existsByPatientId(id)) {
            patient.setStatus(PatientStatus.DISCHARGED);
            patientRepository.save(patient);
        } else {
            patientRepository.delete(patient);
        }
    }
}
