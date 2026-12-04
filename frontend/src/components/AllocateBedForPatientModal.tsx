import React, { useState, useEffect, useMemo } from 'react';
import { Bed, Patient } from '../types';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { AcuityBadge } from './StatusBadge';

interface AllocateBedForPatientModalProps {
  patient: Patient;
  onClose: () => void;
  onSuccess: () => void;
}

export const AllocateBedForPatientModal: React.FC<AllocateBedForPatientModalProps> = ({
  patient,
  onClose,
  onSuccess,
}) => {
  const { user } = useAuth();
  const [beds, setBeds] = useState<Bed[]>([]);
  const [selectedBedId, setSelectedBedId] = useState<number | null>(null);
  const [attendingDoctor, setAttendingDoctor] = useState<string>(
    user?.fullName ? `Dr. ${user.fullName.replace(/^Dr\.\s*/i, '')}` : 'Dr. Arjun Mehta, MD'
  );
  const [notes, setNotes] = useState<string>('Direct allocation from ER Triage Queue');
  const [isLoadingBeds, setIsLoadingBeds] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [conflictMessage, setConflictMessage] = useState<string | null>(null);

  const loadAvailableBeds = async () => {
    setIsLoadingBeds(true);
    try {
      const res = await api.get<Bed[]>('/beds');
      const allBeds = Array.isArray(res.data) ? res.data : [];
      const available = allBeds.filter((b) => b.status === 'AVAILABLE');
      // Sort so recommendedWard beds appear first, then by bedCode
      available.sort((a, b) => {
        const aMatch = a.wardType === patient.recommendedWard ? 0 : 1;
        const bMatch = b.wardType === patient.recommendedWard ? 0 : 1;
        if (aMatch !== bMatch) return aMatch - bMatch;
        return a.bedCode.localeCompare(b.bedCode);
      });
      setBeds(available);
      setSelectedBedId((prev) => {
        if (prev && available.some((b) => b.id === prev)) return prev;
        return available[0]?.id ?? null;
      });
    } catch (err: any) {
      setErrorMessage(err.response?.data?.message || 'Failed to load live available beds.');
    } finally {
      setIsLoadingBeds(false);
    }
  };

  useEffect(() => {
    loadAvailableBeds();
  }, [patient.id]);

  const selectedBed = useMemo(
    () => beds.find((b) => b.id === selectedBedId) || null,
    [beds, selectedBedId]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBed) return;

    setIsSubmitting(true);
    setErrorMessage(null);
    setConflictMessage(null);

    try {
      await api.post('/admissions', {
        bedId: selectedBed.id,
        patientId: patient.id,
        expectedVersion: selectedBed.version,
        attendingDoctor,
        notes,
        terminalId: user?.terminalId || 'ER-DESK-1',
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      if (err.response?.status === 409) {
        setConflictMessage(
          err.response.data?.message ||
            `Bed ${selectedBed.bedCode} was just locked by another terminal. Refreshed available beds below.`
        );
        await loadAvailableBeds();
      } else {
        setErrorMessage(err.response?.data?.message || 'Failed to allocate bed for patient.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-inverse-surface/40 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150">
      <div className="relative w-full max-w-2xl bg-surface-card rounded-2xl shadow-2xl flex flex-col overflow-hidden my-auto border border-border-subtle">
        {/* Top Patient Context Strip */}
        <div className="bg-surface-container-low px-6 py-3 flex items-center justify-between border-b border-border-subtle">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-800 border border-blue-200">
              {patient.patientCode}
            </span>
            <span className="font-bold text-sm text-slate-900 truncate">{patient.fullName}</span>
            <span className="text-slate-400 text-xs">•</span>
            <span className="text-xs text-slate-600">
              {patient.age}y / {patient.gender}
            </span>
          </div>
          <AcuityBadge level={patient.acuityLevel} />
        </div>

        {/* Header */}
        <div className="px-6 pt-5 pb-2 flex items-center justify-between">
          <div>
            <h2 className="font-headline font-bold text-xl text-on-surface">
              Allocate Bed for {patient.fullName}
            </h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Complaint: <strong className="text-slate-700">{patient.chiefComplaint}</strong> • Target Ward:{' '}
              <span className="font-mono font-semibold text-primary">
                {patient.recommendedWard || 'GENERAL'}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-4 flex flex-col gap-4">
          {conflictMessage && (
            <div className="bg-red-50 border border-red-300 rounded-xl p-3 text-xs text-red-900 flex items-start gap-2.5">
              <span className="material-symbols-outlined text-[18px] text-red-600 shrink-0 mt-0.5">
                warning
              </span>
              <div>
                <p className="font-bold">Concurrency Collision (HTTP 409 Conflict)</p>
                <p className="text-red-800 mt-0.5">{conflictMessage}</p>
              </div>
            </div>
          )}

          {errorMessage && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-800 flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] text-red-600">error</span>
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Available Beds Grid */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Select Available Bed ({beds.length} Ready) <span className="text-red-500">*</span>
              </label>
              <button
                type="button"
                onClick={loadAvailableBeds}
                className="text-xs text-primary hover:underline font-medium flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-[14px]">refresh</span>
                <span>Refresh Beds</span>
              </button>
            </div>

            {isLoadingBeds ? (
              <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
                Loading live available hospital beds...
              </div>
            ) : beds.length === 0 ? (
              <div className="p-5 text-center text-xs text-amber-800 bg-amber-50 rounded-xl border border-amber-200">
                No AVAILABLE beds right now. Discharge or mark a CLEANING bed ready in Live Ward Grid first.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-56 overflow-y-auto pr-1">
                {beds.map((b) => {
                  const isSelected = b.id === selectedBedId;
                  const isRecommended = b.wardType === patient.recommendedWard;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelectedBedId(b.id)}
                      className={`p-3 rounded-xl border text-left transition-all flex flex-col gap-1 ${
                        isSelected
                          ? 'border-primary bg-blue-50/70 ring-2 ring-primary/30 shadow-xs'
                          : 'border-border-subtle bg-white hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-sm text-slate-900">
                            {b.bedCode}
                          </span>
                          {isRecommended && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
                              Recommended
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 font-bold">
                          v{b.version}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium">
                        <span>{b.wardType}</span>
                        <span>•</span>
                        <span>Floor {b.floorNumber}</span>
                        {b.hasVentilator && (
                          <>
                            <span>•</span>
                            <span className="text-primary font-semibold">Ventilator</span>
                          </>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Physician & Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Attending Physician
              </label>
              <input
                type="text"
                value={attendingDoctor}
                onChange={(e) => setAttendingDoctor(e.target.value)}
                className="w-full py-2 px-3 bg-white border border-border-subtle rounded-xl text-sm font-medium focus:ring-2 focus:ring-primary focus:outline-none"
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Operating Terminal
              </label>
              <input
                type="text"
                value={user?.terminalId || 'ER-DESK-1'}
                disabled
                className="w-full py-2 px-3 bg-slate-100 border border-border-subtle rounded-xl text-sm font-mono text-slate-600 cursor-not-allowed"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Admission Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full py-2 px-3 bg-white border border-border-subtle rounded-xl text-sm focus:ring-2 focus:ring-primary focus:outline-none"
            />
          </div>

          {/* Footer */}
          <div className="pt-2 flex items-center justify-between border-t border-border-subtle">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 font-mono">
              <span className="material-symbols-outlined text-[15px] text-primary">verified</span>
              <span>
                {selectedBed
                  ? `JPA @Version Lock v${selectedBed.version} on ${selectedBed.bedCode}`
                  : 'Select a bed'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !selectedBed}
                className="px-5 py-2 rounded-xl text-sm font-semibold bg-primary hover:bg-blue-700 text-white shadow-md transition-all flex items-center gap-2 disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Allocating...</span>
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-[18px]">check_circle</span>
                    <span>Allocate {selectedBed?.bedCode || 'Bed'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
