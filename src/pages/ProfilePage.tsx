import React, { useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../services/api';
import type { UserProfile } from '../types';
import { formatDateShort } from '../utils/formatters';

export function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSaving(true);
    try {
      await apiRequest<{ user: UserProfile; message: string }>('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: fullName.trim(),
          ...(newPassword ? { currentPassword, newPassword } : {}),
        }),
      });
      await refreshUser();
      setCurrentPassword('');
      setNewPassword('');
      showToast('success', 'Profile saved', 'Your account settings have been updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  };

  if (!user) return null;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-lg font-bold text-[#102A56] dark:text-white">
          Account Profile
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 rounded-xl bg-[#F5F7FC] p-4 text-xs sm:grid-cols-2 dark:bg-slate-950/60">
          <div>
            <span className="text-slate-500">Email</span>
            <p className="mt-0.5 font-semibold text-[#102A56] dark:text-slate-100">{user.email}</p>
          </div>
          <div>
            <span className="text-slate-500">Role</span>
            <p className="mt-0.5 font-semibold capitalize text-[#102A56] dark:text-slate-100">
              {user.role}
            </p>
          </div>
          {user.student_id && (
            <div>
              <span className="text-slate-500">Student ID</span>
              <p className="font-mono mt-0.5 font-semibold text-[#102A56] dark:text-slate-100">
                {user.student_id}
              </p>
            </div>
          )}
          {user.department_name && (
            <div>
              <span className="text-slate-500">Department</span>
              <p className="mt-0.5 font-semibold text-[#102A56] dark:text-slate-100">
                {user.department_name}
              </p>
            </div>
          )}
          <div>
            <span className="text-slate-500">Member Since</span>
            <p className="tabular-nums mt-0.5 font-medium text-slate-700 dark:text-slate-300">
              {formatDateShort(user.created_at)}
            </p>
          </div>
        </div>

        {errorMsg && (
          <div className="mt-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSave} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Full Name
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#102A56] focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
            <p className="text-xs font-semibold text-[#102A56] dark:text-slate-200">
              Change Password (Optional)
            </p>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs text-slate-600 dark:text-slate-400">
                  Current Password
                </label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#102A56] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 dark:text-slate-400">
                  New Password
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#102A56] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-[#102A56] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#193b75] disabled:opacity-60 dark:bg-[#2563EB]"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
