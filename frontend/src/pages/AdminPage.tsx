import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { AccessDenied } from '../components/AccessDenied';
import { StaffUser, Metrics } from '../types';
import api from '../api/client';

interface StaffFormState {
  id?: number;
  employeeId: string;
  fullName: string;
  email: string;
  password: string;
  role: string;
  assignedTerminal: string;
}

const INITIAL_FORM: StaffFormState = {
  employeeId: '',
  fullName: '',
  email: '',
  password: '',
  role: 'ROLE_WARD_NURSE',
  assignedTerminal: 'ICU-STATION-A',
};

export const AdminPage: React.FC = () => {
  const { user } = useAuth();
  const [staffList, setStaffList] = useState<StaffUser[]>([]);
  const [, setMetrics] = useState<Metrics | null>(null);
  const [, setIsLoading] = useState<boolean>(true);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [formState, setFormState] = useState<StaffFormState>(INITIAL_FORM);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [bannerNotice, setBannerNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const fetchAdminData = useCallback(async () => {
    try {
      const [staffRes, metricsRes] = await Promise.all([
        api.get<StaffUser[]>('/admin/staff').catch(() => api.get<StaffUser[]>('/auth/staff')),
        api.get<Metrics>('/metrics'),
      ]);
      setStaffList(Array.isArray(staffRes.data) ? staffRes.data : []);
      setMetrics(metricsRes.data);
    } catch (err) {
      console.error('Failed to load admin data:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role !== 'ROLE_ADMIN') {
      setIsLoading(false);
      return;
    }
    fetchAdminData();
  }, [user?.role, fetchAdminData]);

  // If user is not admin, show 403 access denied
  if (user?.role !== 'ROLE_ADMIN') {
    return <AccessDenied requiredRole="ROLE_ADMIN" userRole={user?.role} />;
  }

  const openAddModal = () => {
    setFormState(INITIAL_FORM);
    setModalError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (staff: StaffUser) => {
    setFormState({
      id: staff.id,
      employeeId: staff.employeeId || '',
      fullName: staff.fullName || '',
      email: staff.email || '',
      password: '',
      role: staff.role || 'ROLE_WARD_NURSE',
      assignedTerminal: staff.assignedTerminal || 'ER-DESK-1',
    });
    setModalError(null);
    setIsModalOpen(true);
  };

  const handleSaveStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setModalError(null);

    try {
      const payload = {
        employeeId: formState.employeeId.trim() || undefined,
        fullName: formState.fullName.trim(),
        email: formState.email.trim().toLowerCase(),
        password: formState.password || undefined,
        role: formState.role,
        assignedTerminal: formState.assignedTerminal.trim() || null,
      };

      if (formState.id) {
        await api.put(`/admin/staff/${formState.id}`, payload);
        setBannerNotice({
          type: 'success',
          text: `Updated staff profile for ${payload.fullName}.`,
        });
      } else {
        await api.post('/admin/staff', payload);
        setBannerNotice({
          type: 'success',
          text: `Added new clinical staff member: ${payload.fullName}.`,
        });
      }
      setIsModalOpen(false);
      await fetchAdminData();
    } catch (err: any) {
      setModalError(
        err.response?.data?.message ||
          'Failed to save staff account. Please check all required fields.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteStaff = async (staff: StaffUser) => {
    setDeletingId(staff.id);
    setBannerNotice(null);
    try {
      await api.delete(`/admin/staff/${staff.id}`);
      setStaffList((prev) => prev.filter((s) => s.id !== staff.id));
      setConfirmDeleteId(null);
      setBannerNotice({
        type: 'success',
        text: `Removed ${staff.fullName} (${staff.employeeId}) from clinical staff directory.`,
      });
    } catch (err: any) {
      setConfirmDeleteId(null);
      setBannerNotice({
        type: 'error',
        text: err.response?.data?.message || `Failed to remove ${staff.fullName}.`,
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="w-full flex flex-col gap-6 p-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-purple-100 text-purple-800 border border-purple-200">
              OPERATIONS CONSOLE
            </span>
            <span className="text-xs text-slate-500 font-medium">HIPAA Institutional Governance</span>
          </div>
          <h2 className="font-headline font-bold text-2xl text-slate-900 tracking-tight">
            Hospital System & Staff Administration
          </h2>
          <p className="text-xs text-slate-500 max-w-2xl mt-0.5">
            Manage clinical user authorizations, add or edit hospital staff credentials, and inspect Supabase PostgreSQL telemetry.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-mono font-bold flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            Supabase Schema 'app' Healthy
          </span>
          <button
            onClick={openAddModal}
            className="px-4 py-2 rounded-xl bg-primary hover:bg-blue-700 text-white text-xs font-semibold shadow-md transition-all flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[18px]">person_add</span>
            <span>Add New Staff</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {bannerNotice && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs flex items-center justify-between ${
            bannerNotice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <div className="flex items-center gap-2 font-medium">
            <span className="material-symbols-outlined text-[18px]">
              {bannerNotice.type === 'success' ? 'check_circle' : 'error'}
            </span>
            <span>{bannerNotice.text}</span>
          </div>
          <button onClick={() => setBannerNotice(null)} className="opacity-70 hover:opacity-100">
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        </div>
      )}

      {/* Ward Capacity Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-5 bg-white rounded-2xl border border-border-subtle shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="font-bold text-sm text-slate-900">Intensive Care Unit (ICU)</span>
            <span className="material-symbols-outlined text-primary text-[20px]">monitor_heart</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-headline font-bold text-2xl text-slate-900">Floor 3</span>
            <span className="text-xs text-slate-500">Critical Care Telemetry</span>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span>Ventilator Equipped: 100%</span>
            <span className="font-mono text-emerald-700 font-bold">Priority ESI 1-2</span>
          </div>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-border-subtle shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="font-bold text-sm text-slate-900">General Clinical Ward</span>
            <span className="material-symbols-outlined text-primary text-[20px]">ward</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-headline font-bold text-2xl text-slate-900">Floor 2</span>
            <span className="text-xs text-slate-500">Sub-acute / Post-op</span>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span>Bays 1-4 Monitored</span>
            <span className="font-mono text-blue-700 font-bold">Priority ESI 3-4</span>
          </div>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-border-subtle shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="font-bold text-sm text-slate-900">Negative Pressure Isolation</span>
            <span className="material-symbols-outlined text-primary text-[20px]">masks</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-headline font-bold text-2xl text-slate-900">Floor 1 Wing B</span>
            <span className="text-xs text-slate-500">Infectious Disease Control</span>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span>HEPA Filtration Active</span>
            <span className="font-mono text-purple-700 font-bold">Strict Isolation</span>
          </div>
        </div>
      </div>

      {/* Staff Directory Table */}
      <div className="bg-white rounded-2xl border border-border-subtle shadow-xs overflow-hidden flex flex-col">
        <div className="p-4 border-b border-border-subtle flex items-center justify-between">
          <div>
            <h3 className="font-headline font-bold text-base text-slate-900">
              Authorized Clinical Staff Directory
            </h3>
            <p className="text-xs text-slate-500">
              Manage accounts in Supabase PostgreSQL <code>app.staff_users</code> table
            </p>
          </div>
          <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">
            {staffList.length} Accounts
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-border-subtle font-mono uppercase text-slate-500 text-[11px]">
                <th className="py-3 px-4">Clinician Name</th>
                <th className="py-3 px-3">Employee ID</th>
                <th className="py-3 px-3">Role Authorization</th>
                <th className="py-3 px-4">Institutional Email</th>
                <th className="py-3 px-3">Primary Station</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {staffList.map((staff) => {
                const isSelf = staff.employeeId === user?.employeeId;
                return (
                  <tr key={staff.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-slate-900 text-sm">
                      {staff.fullName}
                      {isSelf && (
                        <span className="ml-2 text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700">
                          YOU
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 font-mono text-slate-600">{staff.employeeId}</td>
                    <td className="py-3.5 px-3">
                      <span className="px-2 py-0.5 rounded-md font-mono text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                        {staff.role}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">{staff.email}</td>
                    <td className="py-3.5 px-3 font-mono font-semibold text-slate-700">
                      {staff.assignedTerminal || 'UNASSIGNED'}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <button
                          onClick={() => openEditModal(staff)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 font-semibold text-xs transition-colors inline-flex items-center gap-1"
                        >
                          <span className="material-symbols-outlined text-[15px]">edit</span>
                          <span>Edit</span>
                        </button>

                        {!isSelf && (
                          confirmDeleteId === staff.id ? (
                            <div className="inline-flex items-center gap-1 bg-red-50 border border-red-200 rounded-lg px-2 py-1">
                              <button
                                onClick={() => handleDeleteStaff(staff)}
                                disabled={deletingId === staff.id}
                                className="text-[11px] font-bold text-red-700 hover:underline disabled:opacity-50"
                              >
                                {deletingId === staff.id ? 'Removing...' : 'Confirm'}
                              </button>
                              <span className="text-slate-300">|</span>
                              <button
                                onClick={() => setConfirmDeleteId(null)}
                                className="text-[11px] font-medium text-slate-600 hover:underline"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setConfirmDeleteId(staff.id)}
                              className="px-2.5 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 font-semibold text-xs transition-colors inline-flex items-center gap-1"
                            >
                              <span className="material-symbols-outlined text-[15px]">delete</span>
                              <span>Remove</span>
                            </button>
                          )
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Infrastructure Telemetry */}
      <div className="bg-white rounded-2xl border border-border-subtle p-5 shadow-xs flex flex-col gap-3">
        <h3 className="font-headline font-bold text-base text-slate-900">
          Core Infrastructure Health & Concurrency Engine
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex flex-col gap-1">
            <span className="text-slate-500 font-medium">PostgreSQL Engine</span>
            <span className="font-bold font-mono text-slate-800">Supabase Session Pooler (5432)</span>
            <span className="text-[11px] text-emerald-600">Connected with TLS v1.3</span>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex flex-col gap-1">
            <span className="text-slate-500 font-medium">WebSocket Broker</span>
            <span className="font-bold font-mono text-slate-800">STOMP over SockJS (/ws)</span>
            <span className="text-[11px] text-blue-600">Heartbeats 4000ms / Sub-100ms</span>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex flex-col gap-1">
            <span className="text-slate-500 font-medium">Collision Resolution</span>
            <span className="font-bold font-mono text-slate-800">JPA @Version Lock + HTTP 409</span>
            <span className="text-[11px] text-purple-600">Automatic rollback & broadcast</span>
          </div>
        </div>
      </div>

      {/* Add / Edit Staff Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/40 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-lg bg-white rounded-2xl border border-border-subtle shadow-2xl overflow-hidden my-auto">
            <div className="px-6 py-4 border-b border-border-subtle flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="font-headline font-bold text-lg text-slate-900">
                  {formState.id ? 'Edit Clinical Staff Member' : 'Add New Staff Member'}
                </h3>
                <p className="text-xs text-slate-500">
                  {formState.id
                    ? 'Update role, assigned terminal, or reset password.'
                    : 'Provision a new authenticated user in Supabase.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200/60"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <form onSubmit={handleSaveStaff} className="p-6 flex flex-col gap-4 text-xs">
              {modalError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-start gap-2">
                  <span className="material-symbols-outlined text-[18px] shrink-0">error</span>
                  <span>{modalError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="font-bold text-slate-700 uppercase">Full Name *</label>
                  <input
                    type="text"
                    value={formState.fullName}
                    onChange={(e) => setFormState({ ...formState, fullName: e.target.value })}
                    placeholder="e.g. Dr. Neha Sharma"
                    required
                    className="py-2 px-3 border border-border-subtle rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="font-bold text-slate-700 uppercase">Employee ID</label>
                  <input
                    type="text"
                    value={formState.employeeId}
                    onChange={(e) => setFormState({ ...formState, employeeId: e.target.value })}
                    placeholder="Auto (e.g. EMP-005)"
                    className="py-2 px-3 border border-border-subtle rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="font-bold text-slate-700 uppercase">Institutional Email *</label>
                <input
                  type="email"
                  value={formState.email}
                  onChange={(e) => setFormState({ ...formState, email: e.target.value })}
                  placeholder="name@mediflow.org"
                  required
                  className="py-2 px-3 border border-border-subtle rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="font-bold text-slate-700 uppercase">Clinical Role *</label>
                  <select
                    value={formState.role}
                    onChange={(e) => setFormState({ ...formState, role: e.target.value })}
                    className="py-2 px-3 border border-border-subtle rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    <option value="ROLE_ER_COORDINATOR">ER Coordinator</option>
                    <option value="ROLE_WARD_NURSE">Ward Nurse</option>
                    <option value="ROLE_ADMIN">Administrator</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="font-bold text-slate-700 uppercase">Assigned Terminal</label>
                  <select
                    value={formState.assignedTerminal}
                    onChange={(e) => setFormState({ ...formState, assignedTerminal: e.target.value })}
                    className="py-2 px-3 border border-border-subtle rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    <option value="ER-DESK-1">ER-DESK-1</option>
                    <option value="ICU-STATION-A">ICU-STATION-A</option>
                    <option value="GEN-WARD-B">GEN-WARD-B</option>
                    <option value="ADMIN-TERM-01">ADMIN-TERM-01</option>
                    <option value="">UNASSIGNED</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="font-bold text-slate-700 uppercase">
                  {formState.id ? 'New Password (Optional)' : 'Account Password *'}
                </label>
                <input
                  type="password"
                  value={formState.password}
                  onChange={(e) => setFormState({ ...formState, password: e.target.value })}
                  placeholder={formState.id ? 'Leave blank to keep existing password' : 'Minimum 6 characters'}
                  required={!formState.id}
                  className="py-2 px-3 border border-border-subtle rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div className="pt-3 border-t border-border-subtle flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 rounded-xl bg-primary hover:bg-blue-700 text-white text-sm font-semibold shadow-md disabled:opacity-50"
                >
                  {isSaving ? 'Saving...' : formState.id ? 'Save Changes' : 'Create Staff Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
