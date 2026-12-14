import { useCallback, useEffect, useState } from 'react';
import { api, getApiErrorMessage } from '../lib/api.ts';
import type { AuthUser, UserRole } from '../types/student.ts';

interface RoleAccessPanelProps {
  currentUserId: number;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function RoleAccessPanel({ currentUserId, onNotify }: RoleAccessPanelProps) {
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get<{ users: AuthUser[] }>('/auth/users');
      setUsers(response.data.users);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load user accounts.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleRoleChange = async (userId: number, role: UserRole) => {
    setUpdatingId(userId);
    try {
      const response = await api.patch<{ user: AuthUser }>(`/auth/users/${userId}/role`, { role });
      setUsers((prev) => prev.map((item) => (item.id === userId ? response.data.user : item)));
      onNotify('success', `Updated role for ${response.data.user.name} to ${role}.`);
    } catch (err) {
      onNotify('error', getApiErrorMessage(err, 'Unable to update role.'));
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-6 py-4">
        <h2 className="text-base font-semibold text-slate-900">Role-Based Access Control</h2>
        <p className="mt-1 text-sm text-slate-600">
          Admins and Staff can create, edit, and delete any student record. Students can browse
          the directory and update their own linked profile.
        </p>
      </div>

      {error && (
        <div className="m-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
            <tr>
              <th className="px-6 py-3">User ID</th>
              <th className="px-6 py-3">Name</th>
              <th className="px-6 py-3">Email</th>
              <th className="px-6 py-3">Access Role</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {loading ? (
              Array.from({ length: 4 }).map((_, idx) => (
                <tr key={idx} className="animate-pulse">
                  <td className="px-6 py-3.5">
                    <div className="h-4 w-10 rounded bg-slate-200" />
                  </td>
                  <td className="px-6 py-3.5">
                    <div className="h-4 w-36 rounded bg-slate-200" />
                  </td>
                  <td className="px-6 py-3.5">
                    <div className="h-4 w-44 rounded bg-slate-200" />
                  </td>
                  <td className="px-6 py-3.5">
                    <div className="h-8 w-28 rounded bg-slate-200" />
                  </td>
                </tr>
              ))
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-6 py-8 text-center text-sm text-slate-500">
                  No registered user accounts found.
                </td>
              </tr>
            ) : (
              users.map((account) => {
                const isSelf = account.id === currentUserId;
                return (
                  <tr key={account.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5 font-mono tabular-nums text-slate-500">
                      #{account.id}
                    </td>
                    <td className="px-6 py-3.5 font-medium text-slate-900">
                      {account.name}
                      {isSelf && <span className="ml-2 text-xs font-normal text-slate-500">(You)</span>}
                    </td>
                    <td className="px-6 py-3.5 text-slate-600">{account.email}</td>
                    <td className="px-6 py-3.5">
                      <select
                        aria-label={`Role for ${account.name}`}
                        value={account.role}
                        disabled={isSelf || updatingId === account.id}
                        onChange={(e) => void handleRoleChange(account.id, e.target.value as UserRole)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-600 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
                      >
                        <option value="admin">Admin</option>
                        <option value="staff">Staff</option>
                        <option value="student">Student</option>
                      </select>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
