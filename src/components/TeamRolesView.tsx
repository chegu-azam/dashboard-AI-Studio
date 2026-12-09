import { useEffect, useState, type FormEvent } from 'react';
import { ShieldCheck, UserPlus, X } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { PortalUser, UserRole } from '../types/portal';
import { formatRoleLabel } from './StandingLabel';

interface TeamRolesViewProps {
  token: string;
  currentUser: PortalUser;
  onUserUpdated: (updated: PortalUser) => void;
  onNotify: (message: string) => void;
}

export function TeamRolesView({
  token,
  currentUser,
  onUserUpdated,
  onNotify,
}: TeamRolesViewProps) {
  const [users, setUsers] = useState<PortalUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [showAddMember, setShowAddMember] = useState(false);
  const [memberName, setMemberName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [memberPassword, setMemberPassword] = useState('');
  const [memberRole, setMemberRole] = useState<UserRole>('manager');
  const [savingMember, setSavingMember] = useState(false);
  const [memberError, setMemberError] = useState<string | null>(null);

  const fetchUsers = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ users: PortalUser[] }>('/api/users', { token });
      setUsers(res.users);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load portal users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [token]);

  const handleRoleChange = async (userId: string, nextRole: UserRole) => {
    setUpdatingId(userId);
    setError(null);
    try {
      const res = await apiRequest<{ user: PortalUser }>(`/api/users/${userId}/role`, {
        method: 'PATCH',
        token,
        body: { role: nextRole },
      });
      setUsers((prev) => prev.map((u) => (u.id === userId ? res.user : u)));
      if (userId === currentUser.id) {
        onUserUpdated(res.user);
      }
      onNotify(`Updated ${res.user.name} to ${formatRoleLabel(nextRole)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to change user role');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleAddMember = async (event: FormEvent) => {
    event.preventDefault();
    setSavingMember(true);
    setMemberError(null);
    try {
      const res = await apiRequest<{ user: PortalUser }>('/api/users', {
        method: 'POST',
        token,
        body: {
          name: memberName,
          email: memberEmail,
          password: memberPassword,
          role: memberRole,
        },
      });
      setUsers((prev) => [...prev, res.user]);
      setShowAddMember(false);
      setMemberName('');
      setMemberEmail('');
      setMemberPassword('');
      setMemberRole('manager');
      onNotify(`Provisioned ${formatRoleLabel(res.user.role)} account for ${res.user.name}`);
    } catch (err) {
      setMemberError(
        err instanceof Error ? err.message : 'Unable to provision team member'
      );
    } finally {
      setSavingMember(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* RBAC Tier Summary Matrix */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Admin</h3>
            <ShieldCheck className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
          </div>
          <p className="mt-2 text-xs text-slate-600 leading-relaxed">
            Full governance: manage team roles, create cohorts, enroll or delete student
            records, and inspect audit logs.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900">Manager</h3>
          <p className="mt-2 text-xs text-slate-600 leading-relaxed">
            Academic operations: enroll new students, update assessment scores and
            attendance, export CSV reports, and view logs.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900">Viewer</h3>
          <p className="mt-2 text-xs text-slate-600 leading-relaxed">
            Read-only analytics: explore cohort trajectories, filter student standing,
            and export non-destructive summary CSVs.
          </p>
        </div>
      </div>

      {/* Team Directory & Role Switcher */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Portal Members &amp; Role Assignments
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Changes take effect immediately on the user&apos;s next request
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setMemberError(null);
              setShowAddMember(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add Team Member</span>
          </button>
        </div>

        {error && (
          <div className="m-4 px-4 py-2.5 text-xs text-[#DC2626] bg-red-50 border border-red-200 rounded-lg">
            {error}
          </div>
        )}

        {loading ? (
          <div className="p-6 space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-10 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 pl-5 pr-3">Member</th>
                  <th className="py-3 px-3">Email</th>
                  <th className="py-3 px-3">Joined</th>
                  <th className="py-3 pl-3 pr-5 text-right">Assigned Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {users.map((member) => (
                  <tr key={member.id} className="h-12 hover:bg-slate-50/60">
                    <td className="py-2.5 pl-5 pr-3 font-medium text-slate-900">
                      {member.name}
                      {member.id === currentUser.id && (
                        <span className="ml-2 text-xs font-normal text-slate-500">
                          (You)
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-600">{member.email}</td>
                    <td className="py-2.5 px-3 text-xs font-mono tabular-nums text-slate-500">
                      {new Date(member.createdAt).toLocaleDateString('en-MY', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </td>
                    <td className="py-2.5 pl-3 pr-5 text-right">
                      <select
                        aria-label={`Role for ${member.name}`}
                        disabled={updatingId === member.id}
                        value={member.role}
                        onChange={(e) =>
                          handleRoleChange(member.id, e.target.value as UserRole)
                        }
                        className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                      >
                        <option value="admin">Admin</option>
                        <option value="manager">Manager</option>
                        <option value="viewer">Viewer</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Team Member Drawer */}
      {showAddMember && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/35 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Provision Team Member"
        >
          <div className="w-full max-w-md bg-white h-full border-l border-slate-200 p-6 overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <h3 className="text-lg font-semibold text-slate-900">
                Add Team Member
              </h3>
              <button
                type="button"
                onClick={() => setShowAddMember(false)}
                aria-label="Close modal"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddMember} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={memberName}
                  onChange={(e) => setMemberName(e.target.value)}
                  placeholder="Prof. Marcus Tan"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={memberEmail}
                  onChange={(e) => setMemberEmail(e.target.value)}
                  placeholder="marcus.tan@akademia.edu"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Assigned Role
                </label>
                <select
                  value={memberRole}
                  onChange={(e) => setMemberRole(e.target.value as UserRole)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                >
                  <option value="admin">Admin</option>
                  <option value="manager">Manager</option>
                  <option value="viewer">Viewer</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Initial Password
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={memberPassword}
                  onChange={(e) => setMemberPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                />
              </div>

              {memberError && (
                <div className="px-3 py-2 text-xs text-[#DC2626] bg-red-50 border border-red-200 rounded-lg">
                  {memberError}
                </div>
              )}

              <div className="pt-2 flex items-center gap-3">
                <button
                  type="submit"
                  disabled={savingMember}
                  className="flex-1 px-4 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  {savingMember ? 'Provisioning...' : 'Create Account'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddMember(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
