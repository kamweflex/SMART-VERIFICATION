import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  Search,
  ShieldCheck,
  Square,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { apiRequest, formatDateTime } from '../lib/api.ts';

interface AdminPermissionOption {
  code: string;
  description: string;
}

interface RolePreset {
  name: string;
  description: string;
  permissions: string[];
}

interface AdminMemberRow {
  adminId: number;
  userId: number;
  fullName: string;
  email: string;
  phone: string;
  accountStatus: string;
  roleName: string;
  department: string;
  isActive: boolean;
  permissions: string[];
  lastLoginAt: string | null;
  createdAt: string;
}

interface CandidateUserRow {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  accountStatus: string;
}

interface AdminTeamPanelProps {
  currentUserId: number;
  currentUserPermissions: string[];
}

const PERMISSION_LABELS: Record<string, string> = {
  'overview:read': 'Overview & Analytics',
  'customers:manage': 'Accounts & Messages',
  'verifications:read': 'Verifications (View & Approve)',
  'pricing:manage': 'Services & Pricing',
  'api_config:manage': 'API, Virtual Purchases & Optimizer',
  'finance:manage': 'Finance, Wallets & Refunds',
  'audit:read': 'Audit & API Logs',
  'admins:manage': 'Admins & Permissions',
};

function labelForPermission(code: string): string {
  return PERMISSION_LABELS[code] || code;
}

interface InlineNotice {
  kind: 'success' | 'error';
  text: string;
}

const InlineNoticeBox: React.FC<{ notice: InlineNotice | null }> = ({ notice }) => {
  if (!notice) return null;
  return (
    <div
      role="status"
      className={`mt-2.5 rounded-lg border px-3 py-2 text-xs font-medium ${
        notice.kind === 'success'
          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
          : 'bg-red-50 border-red-200 text-red-700'
      }`}
    >
      {notice.text}
    </div>
  );
};

interface PermissionChecklistProps {
  allPermissions: AdminPermissionOption[];
  rolePresets: RolePreset[];
  selected: string[];
  allowedToGrant: Set<string>;
  lockedCodes?: string[];
  onChange: (next: string[], presetName?: string) => void;
}

const PermissionChecklist: React.FC<PermissionChecklistProps> = ({
  allPermissions,
  rolePresets,
  selected,
  allowedToGrant,
  lockedCodes = [],
  onChange,
}) => {
  const grantableCodes = useMemo(
    () => allPermissions.map((p) => p.code).filter((c) => allowedToGrant.has(c)),
    [allPermissions, allowedToGrant],
  );
  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const lockedSet = useMemo(() => new Set(lockedCodes), [lockedCodes]);

  const allSelected =
    grantableCodes.length > 0 && grantableCodes.every((code) => selectedSet.has(code));

  const handleToggleAll = () => {
    if (allSelected) {
      const keepLocked = grantableCodes.filter((c) => lockedSet.has(c));
      onChange(keepLocked, undefined);
    } else {
      const merged = Array.from(new Set([...lockedCodes, ...grantableCodes]));
      onChange(merged, undefined);
    }
  };

  const handleToggleCode = (code: string) => {
    if (!allowedToGrant.has(code) || lockedSet.has(code)) return;
    if (selectedSet.has(code)) {
      onChange(selected.filter((c) => c !== code), undefined);
    } else {
      onChange([...selected, code], undefined);
    }
  };

  const handleApplyPreset = (preset: RolePreset) => {
    const allowed = preset.permissions.filter((c) => allowedToGrant.has(c));
    const merged = Array.from(new Set([...lockedCodes, ...allowed]));
    onChange(merged, preset.name);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-[#083D1F]">Quick Presets:</span>
          {rolePresets.map((preset) => (
            <button
              key={preset.name}
              type="button"
              onClick={() => handleApplyPreset(preset)}
              className="px-2.5 py-1 rounded-md border border-slate-200 bg-white text-[11px] font-medium text-slate-700 hover:border-[#0D5C2F] hover:text-[#083D1F] transition-colors"
            >
              {preset.name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono text-slate-500">
            {selected.length}/{allPermissions.length} selected
          </span>
          <button
            type="button"
            onClick={handleToggleAll}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#0D5C2F]/30 bg-[#EEF6F1] text-[11px] font-semibold text-[#083D1F] hover:bg-[#DDEEE4] transition-colors"
          >
            {allSelected ? <Square className="w-3.5 h-3.5" /> : <CheckSquare className="w-3.5 h-3.5" />}
            {allSelected ? 'Clear All' : 'Select All Options'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {allPermissions.map((perm) => {
          const checked = selectedSet.has(perm.code);
          const canGrant = allowedToGrant.has(perm.code);
          const isLocked = lockedSet.has(perm.code);
          return (
            <label
              key={perm.code}
              className={`flex items-start gap-2.5 rounded-lg border p-2.5 transition-colors ${
                checked
                  ? 'border-[#0D5C2F] bg-[#EEF6F1]'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              } ${!canGrant || isLocked ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <input
                type="checkbox"
                checked={checked}
                disabled={!canGrant || isLocked}
                onChange={() => handleToggleCode(perm.code)}
                className="mt-0.5 accent-[#083D1F]"
              />
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-[#083D1F] leading-tight">
                  {labelForPermission(perm.code)}
                </span>
                <span className="block mt-0.5 text-[11px] text-slate-600 leading-snug">
                  {perm.description}
                </span>
                {isLocked && (
                  <span className="block mt-0.5 text-[10px] font-medium text-emerald-800">
                    Required for your own account
                  </span>
                )}
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
};

export const AdminTeamPanel: React.FC<AdminTeamPanelProps> = ({
  currentUserId,
  currentUserPermissions,
}) => {
  const [adminsList, setAdminsList] = useState<AdminMemberRow[]>([]);
  const [allPermissions, setAllPermissions] = useState<AdminPermissionOption[]>([]);
  const [rolePresets, setRolePresets] = useState<RolePreset[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Add / Promote Admin form state
  const [mode, setMode] = useState<'promote' | 'create'>('promote');
  const [candidateSearch, setCandidateSearch] = useState('');
  const [candidates, setCandidates] = useState<CandidateUserRow[]>([]);
  const [selectedCandidateId, setSelectedCandidateId] = useState<string>('');
  const [createForm, setCreateForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
  });
  const [department, setDepartment] = useState('Platform Operations');
  const [selectedPreset, setSelectedPreset] = useState<string | undefined>(undefined);
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [submittingAdd, setSubmittingAdd] = useState(false);
  const [addNotice, setAddNotice] = useState<InlineNotice | null>(null);

  // Edit / Audit existing admin state
  const [editingUserId, setEditingUserId] = useState<number | null>(null);
  const [editDepartment, setEditDepartment] = useState('');
  const [editIsActive, setEditIsActive] = useState(true);
  const [editPreset, setEditPreset] = useState<string | undefined>(undefined);
  const [editPermissions, setEditPermissions] = useState<string[]>([]);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editNotice, setEditNotice] = useState<InlineNotice | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<number | null>(null);
  const [removingId, setRemovingId] = useState<number | null>(null);

  const allowedToGrant = useMemo(() => new Set(currentUserPermissions), [currentUserPermissions]);

  const loadAdmins = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await apiRequest<{
        admins: AdminMemberRow[];
        permissions: AdminPermissionOption[];
        rolePresets: RolePreset[];
      }>('/api/admin/admins');
      setAdminsList(data.admins);
      setAllPermissions(data.permissions);
      setRolePresets(data.rolePresets);
      setSelectedPermissions((prev) => {
        if (prev.length > 0) return prev;
        return data.permissions
          .map((p) => p.code)
          .filter((code) => code === 'overview:read' || code === 'verifications:read');
      });
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load administrators.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadCandidates = useCallback(async (q: string) => {
    try {
      const data = await apiRequest<{ candidates: CandidateUserRow[] }>(
        `/api/admin/admins/candidates?q=${encodeURIComponent(q)}`,
      );
      setCandidates(data.candidates);
    } catch {
      // Keep previous list if transient failure
    }
  }, []);

  useEffect(() => {
    void loadAdmins();
    void loadCandidates('');
  }, [loadAdmins, loadCandidates]);

  const handleAddOrPromote = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddNotice(null);

    if (selectedPermissions.length === 0) {
      setAddNotice({ kind: 'error', text: 'Select at least one permission option for this admin.' });
      return;
    }

    if (mode === 'promote' && !selectedCandidateId) {
      setAddNotice({ kind: 'error', text: 'Choose an existing account to promote to admin.' });
      return;
    }

    setSubmittingAdd(true);
    try {
      const payload =
        mode === 'promote'
          ? {
              mode: 'promote',
              userId: Number(selectedCandidateId),
              department: department.trim() || 'Platform Operations',
              rolePreset: selectedPreset,
              permissions: selectedPermissions,
            }
          : {
              mode: 'create',
              fullName: createForm.fullName.trim(),
              email: createForm.email.trim(),
              phone: createForm.phone.trim(),
              password: createForm.password,
              department: department.trim() || 'Platform Operations',
              rolePreset: selectedPreset,
              permissions: selectedPermissions,
            };

      const res = await apiRequest<{ ok: boolean; message: string }>('/api/admin/admins', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      setAddNotice({ kind: 'success', text: res.message });
      setSelectedCandidateId('');
      setCreateForm({ fullName: '', email: '', phone: '', password: '' });
      await Promise.all([loadAdmins(), loadCandidates(candidateSearch)]);
    } catch (err) {
      setAddNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to save administrator access.',
      });
    } finally {
      setSubmittingAdd(false);
    }
  };

  const openEditor = (member: AdminMemberRow) => {
    setEditingUserId(member.userId);
    setEditDepartment(member.department);
    setEditIsActive(member.isActive);
    setEditPreset(member.roleName === 'Custom Role' ? undefined : member.roleName);
    setEditPermissions([...member.permissions]);
    setEditNotice(null);
    setConfirmRemoveId(null);
  };

  const handleSaveEdit = async (member: AdminMemberRow) => {
    setEditNotice(null);
    if (editPermissions.length === 0) {
      setEditNotice({ kind: 'error', text: 'Keep at least one permission selected.' });
      return;
    }

    setSavingEdit(true);
    try {
      const res = await apiRequest<{ ok: boolean; message: string }>(
        `/api/admin/admins/${member.userId}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            department: editDepartment.trim() || 'Platform Operations',
            isActive: editIsActive,
            rolePreset: editPreset,
            permissions: editPermissions,
          }),
        },
      );
      setEditNotice({ kind: 'success', text: res.message });
      await loadAdmins();
    } catch (err) {
      setEditNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to update administrator permissions.',
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleRemoveAdmin = async (member: AdminMemberRow) => {
    setEditNotice(null);
    setRemovingId(member.userId);
    try {
      const res = await apiRequest<{ ok: boolean; message: string }>(
        `/api/admin/admins/${member.userId}`,
        { method: 'DELETE' },
      );
      setConfirmRemoveId(null);
      setEditingUserId(null);
      setAddNotice({ kind: 'success', text: res.message });
      await Promise.all([loadAdmins(), loadCandidates(candidateSearch)]);
    } catch (err) {
      setEditNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to remove admin access.',
      });
    } finally {
      setRemovingId(null);
    }
  };

  const activeCount = adminsList.filter((a) => a.isActive).length;

  return (
    <div className="space-y-6">
      {/* Compact Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl bg-[#083D1F] text-white p-4">
          <p className="text-xs text-emerald-200">Total Administrators</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">{adminsList.length}</p>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Active Admins</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">{activeCount}</p>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Permission Options</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#083D1F] tabular-nums">{allPermissions.length}</p>
        </div>
      </div>

      {/* Add or Promote Admin Card */}
      <form
        onSubmit={handleAddOrPromote}
        className="rounded-xl bg-white border border-slate-200 p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-[#083D1F] flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#0D5C2F]" />
              Add or Promote Administrator
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Choose an existing account or create a new admin, then pick the exact options they can access.
            </p>
          </div>
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('promote');
                setAddNotice(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                mode === 'promote'
                  ? 'bg-[#083D1F] text-white'
                  : 'text-slate-600 hover:text-[#083D1F]'
              }`}
            >
              Promote Existing User
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('create');
                setAddNotice(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                mode === 'create'
                  ? 'bg-[#083D1F] text-white'
                  : 'text-slate-600 hover:text-[#083D1F]'
              }`}
            >
              Create New Admin
            </button>
          </div>
        </div>

        {mode === 'promote' ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2 space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Find & Select Account</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={candidateSearch}
                    onChange={(e) => setCandidateSearch(e.target.value)}
                    placeholder="Search user name, email, or phone..."
                    className="w-full rounded-lg border border-slate-300 pl-8 pr-3 py-2 text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void loadCandidates(candidateSearch)}
                  className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Search
                </button>
              </div>
              <select
                value={selectedCandidateId}
                onChange={(e) => setSelectedCandidateId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
              >
                <option value="">
                  {candidates.length === 0
                    ? 'No customer accounts found'
                    : `Select from ${candidates.length} account(s)...`}
                </option>
                {candidates.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName} — {c.email}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Department / Title</label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g. Support & Operations"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={createForm.fullName}
                onChange={(e) => setCreateForm((p) => ({ ...p, fullName: e.target.value }))}
                placeholder="e.g. Ada Okonkwo"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
              <input
                type="email"
                required
                value={createForm.email}
                onChange={(e) => setCreateForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="admin@domain.com"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phone (optional)</label>
              <input
                type="tel"
                value={createForm.phone}
                onChange={(e) => setCreateForm((p) => ({ ...p, phone: e.target.value }))}
                placeholder="08030000000"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Temporary Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={createForm.password}
                onChange={(e) => setCreateForm((p) => ({ ...p, password: e.target.value }))}
                placeholder="Min 8 characters"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Department</label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="Platform Operations"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
          </div>
        )}

        <div className="pt-2 border-t border-slate-100">
          <PermissionChecklist
            allPermissions={allPermissions}
            rolePresets={rolePresets}
            selected={selectedPermissions}
            allowedToGrant={allowedToGrant}
            onChange={(next, preset) => {
              setSelectedPermissions(next);
              setSelectedPreset(preset);
            }}
          />
        </div>

        <div className="pt-1">
          <button
            type="submit"
            disabled={submittingAdd}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#083D1F] text-white text-xs font-semibold hover:bg-[#0D5C2F] disabled:opacity-60 ${
              submittingAdd ? 'sv-btn-loading' : ''
            }`}
          >
            <UserCheck className="w-4 h-4" />
            {mode === 'promote' ? 'Grant Admin Access' : 'Create Admin Account'}
          </button>
          <InlineNoticeBox notice={addNotice} />
        </div>
      </form>

      {/* Admin Audit List */}
      <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-[#083D1F] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#0D5C2F]" />
              Current Administrators & Permission Audit
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Review every admin&apos;s access level and click Edit / Audit to change options or pause access.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadAdmins()}
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="p-6 text-xs text-slate-500">Loading administrators...</div>
        ) : loadError ? (
          <div className="p-6 text-xs text-red-700">{loadError}</div>
        ) : adminsList.length === 0 ? (
          <div className="p-6 text-xs text-slate-500">No administrator accounts found.</div>
        ) : (
          <div className="divide-y divide-slate-200">
            {adminsList.map((member) => {
              const isSelf = member.userId === currentUserId;
              const isEditing = editingUserId === member.userId;
              const hasAll = allPermissions.length > 0 && member.permissions.length === allPermissions.length;

              return (
                <div key={member.adminId} className="p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-sm font-semibold text-[#083D1F]">
                          {member.fullName}
                        </span>
                        {isSelf && (
                          <span className="text-[11px] font-semibold text-emerald-800">
                            (You)
                          </span>
                        )}
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                            member.isActive
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {member.isActive ? 'Active' : 'Paused'}
                        </span>
                        <span className="text-[11px] font-mono text-slate-600">
                          {member.roleName}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5 break-all">
                        {member.email} · {member.department}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1">
                        Access:{' '}
                        <span className="font-medium text-slate-700">
                          {hasAll
                            ? `All ${member.permissions.length} options`
                            : member.permissions.map(labelForPermission).join(', ') || 'None'}
                        </span>
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Last login: {member.lastLoginAt ? formatDateTime(member.lastLoginAt) : 'Never'} · Added:{' '}
                        {formatDateTime(member.createdAt)}
                      </p>
                    </div>

                    <div className="shrink-0">
                      {isEditing ? (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingUserId(null);
                            setEditNotice(null);
                            setConfirmRemoveId(null);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <X className="w-3.5 h-3.5" />
                          Close
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openEditor(member)}
                          className="px-3.5 py-2 rounded-lg bg-[#EEF6F1] border border-[#0D5C2F]/25 text-xs font-semibold text-[#083D1F] hover:bg-[#DDEEE4]"
                        >
                          Edit / Audit Access
                        </button>
                      )}
                    </div>
                  </div>

                  {isEditing && (
                    <div className="rounded-xl bg-[#F8FAF9] border border-slate-200 p-4 space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Department / Title
                          </label>
                          <input
                            type="text"
                            value={editDepartment}
                            onChange={(e) => setEditDepartment(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
                          />
                        </div>
                        <div className="flex items-end pb-1.5">
                          <label
                            className={`inline-flex items-center gap-2 text-xs font-medium text-slate-700 ${
                              isSelf ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={editIsActive}
                              disabled={isSelf}
                              onChange={(e) => setEditIsActive(e.target.checked)}
                              className="accent-[#083D1F]"
                            />
                            Admin access active
                          </label>
                        </div>
                      </div>

                      <PermissionChecklist
                        allPermissions={allPermissions}
                        rolePresets={rolePresets}
                        selected={editPermissions}
                        allowedToGrant={allowedToGrant}
                        lockedCodes={isSelf ? ['admins:manage'] : []}
                        onChange={(next, preset) => {
                          setEditPermissions(next);
                          setEditPreset(preset);
                        }}
                      />

                      <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={savingEdit}
                            onClick={() => void handleSaveEdit(member)}
                            className={`px-4 py-2 rounded-lg bg-[#083D1F] text-white text-xs font-semibold hover:bg-[#0D5C2F] disabled:opacity-60 ${
                              savingEdit ? 'sv-btn-loading' : ''
                            }`}
                          >
                            Save Permissions
                          </button>

                          {!isSelf && confirmRemoveId !== member.userId && (
                            <button
                              type="button"
                              onClick={() => setConfirmRemoveId(member.userId)}
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-200 bg-white text-xs font-semibold text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Remove Admin
                            </button>
                          )}

                          {!isSelf && confirmRemoveId === member.userId && (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                disabled={removingId === member.userId}
                                onClick={() => void handleRemoveAdmin(member)}
                                className={`px-3 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800 disabled:opacity-60 ${
                                  removingId === member.userId ? 'sv-btn-loading' : ''
                                }`}
                              >
                                Confirm Remove Admin
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmRemoveId(null)}
                                className="px-2.5 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-600 hover:bg-white"
                              >
                                Cancel
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                      <InlineNoticeBox notice={editNotice} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
