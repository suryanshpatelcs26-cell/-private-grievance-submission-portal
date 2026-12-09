import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import {
  Bell,
  FilePlus2,
  FolderOpen,
  LayoutDashboard,
  Plus,
  Search,
  UserCircle,
} from 'lucide-react';
import { DashboardLayout, type SidebarNavItem } from '../../layouts/DashboardLayout';
import { apiRequest } from '../../services/api';
import type { Complaint } from '../../types';
import { formatDateShort, priorityColorClass, priorityLabel, statusColorClass } from '../../utils/formatters';
import { StatCardsSkeleton, TableSkeleton } from '../../components/Skeletons';
import { SubmitComplaintPage } from '../../pages/SubmitComplaintPage';
import { TrackComplaintPage } from '../../pages/TrackComplaintPage';
import { NotificationsPage } from '../../pages/NotificationsPage';
import { ProfilePage } from '../../pages/ProfilePage';

const STUDENT_NAV: SidebarNavItem[] = [
  { label: 'Dashboard', to: '/student', icon: LayoutDashboard, matchExact: true },
  { label: 'Submit Grievance', to: '/student/submit', icon: FilePlus2 },
  { label: 'My Complaints', to: '/student/complaints', icon: FolderOpen },
  { label: 'Track Complaint', to: '/student/track', icon: Search },
  { label: 'Notifications', to: '/student/notifications', icon: Bell },
  { label: 'My Profile', to: '/student/profile', icon: UserCircle },
];

function StudentOverview({ showAll = false }: { showAll?: boolean }) {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const loadComplaints = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await apiRequest<{ complaints: Complaint[] }>('/api/complaints?limit=100');
      setComplaints(data.complaints);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load complaints.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadComplaints();
  }, [loadComplaints]);

  const stats = useMemo(() => {
    const total = complaints.length;
    const pending = complaints.filter((c) =>
      ['Submitted', 'Acknowledged', 'Assigned', 'Under Review'].includes(c.current_status)
    ).length;
    const inProgress = complaints.filter((c) => c.current_status === 'In Progress').length;
    const resolved = complaints.filter((c) =>
      ['Resolved', 'Closed'].includes(c.current_status)
    ).length;
    return { total, pending, inProgress, resolved };
  }, [complaints]);

  const filtered = useMemo(() => {
    return complaints.filter((c) => {
      if (statusFilter && c.current_status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          c.complaint_number.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [complaints, search, statusFilter]);

  const visibleRows = showAll ? filtered : filtered.slice(0, 6);

  return (
    <div className="space-y-6">
      {!showAll && (
        <>
          {loading ? (
            <StatCardsSkeleton count={4} />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Total Complaints
                </p>
                <p className="font-display tabular-nums mt-2 text-3xl font-bold text-[#102A56] dark:text-white">
                  {stats.total}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Pending Complaints
                </p>
                <p className="font-display tabular-nums mt-2 text-3xl font-bold text-amber-600 dark:text-amber-400">
                  {stats.pending}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  In Progress
                </p>
                <p className="font-display tabular-nums mt-2 text-3xl font-bold text-[#2563EB] dark:text-blue-400">
                  {stats.inProgress}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Resolved Complaints
                </p>
                <p className="font-display tabular-nums mt-2 text-3xl font-bold text-emerald-600 dark:text-emerald-400">
                  {stats.resolved}
                </p>
              </div>
            </div>
          )}
        </>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-[#102A56] dark:text-white">
            {showAll ? 'My Complaints' : 'Recent Complaints'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Click any reference ID to inspect the full seven-stage timeline and updates.
          </p>
        </div>
        <Link
          to="/student/submit"
          className="inline-flex items-center gap-2 rounded-lg bg-[#102A56] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#193b75] dark:bg-[#2563EB]"
        >
          <Plus className="h-4 w-4" />
          New Grievance
        </Link>
      </div>

      {showAll && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Reference ID, title, or category..."
              className="w-full rounded-lg border border-slate-200 bg-[#F5F7FC] py-2 pr-3 pl-9 text-xs text-[#102A56] focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-[#F5F7FC] px-3 py-2 text-xs text-[#102A56] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <option value="">All Statuses</option>
            <option value="Acknowledged">Acknowledged</option>
            <option value="Assigned">Assigned</option>
            <option value="Under Review">Under Review</option>
            <option value="In Progress">In Progress</option>
            <option value="Resolved">Resolved</option>
            <option value="Closed">Closed</option>
          </select>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <TableSkeleton rows={5} />
      ) : visibleRows.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center dark:border-slate-800 dark:bg-slate-900">
          <FolderOpen className="mx-auto h-9 w-9 text-slate-300 dark:text-slate-600" />
          <h3 className="font-display mt-3 text-base font-semibold text-[#102A56] dark:text-slate-100">
            No grievances found
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Submit your first private grievance to receive an official reference ID and tracking
            timeline.
          </p>
          <Link
            to="/student/submit"
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
          >
            Submit Grievance
          </Link>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-[#F5F7FC] text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3.5 font-semibold">Complaint ID</th>
                <th className="px-5 py-3.5 font-semibold">Title &amp; Latest Update</th>
                <th className="px-5 py-3.5 font-semibold">Department</th>
                <th className="px-5 py-3.5 font-semibold">Priority</th>
                <th className="px-5 py-3.5 font-semibold">Status</th>
                <th className="px-5 py-3.5 font-semibold">Submitted</th>
                <th className="px-5 py-3.5 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleRows.map((c) => (
                <tr
                  key={c.id}
                  className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                >
                  <td className="font-mono px-5 py-4 font-semibold text-[#2563EB] dark:text-blue-400">
                    {c.complaint_number}
                  </td>
                  <td className="max-w-xs px-5 py-4">
                    <p className="truncate font-semibold text-[#102A56] dark:text-slate-100">
                      {c.title}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {c.latest_remarks || c.category}
                    </p>
                  </td>
                  <td className="px-5 py-4 text-slate-600 dark:text-slate-300">
                    {c.department_name}
                  </td>
                  <td className={`px-5 py-4 ${priorityColorClass(c.priority)}`}>
                    {priorityLabel(c.priority)}
                  </td>
                  <td className={`px-5 py-4 font-semibold ${statusColorClass(c.current_status)}`}>
                    {c.current_status}
                  </td>
                  <td className="tabular-nums px-5 py-4 text-slate-500 dark:text-slate-400">
                    {formatDateShort(c.created_at)}
                  </td>
                  <td className="px-5 py-4 text-right">
                    <Link
                      to={`/track/${c.complaint_number}`}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-[#102A56] hover:border-[#2563EB] hover:text-[#2563EB] dark:border-slate-700 dark:text-slate-200"
                    >
                      Track
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function StudentDashboard() {
  return (
    <DashboardLayout
      title="Student Grievance Workspace"
      subtitle="Submit confidential reports, download acknowledgements, and track resolutions"
      navItems={STUDENT_NAV}
    >
      <Routes>
        <Route index element={<StudentOverview />} />
        <Route path="submit" element={<SubmitComplaintPage />} />
        <Route path="complaints" element={<StudentOverview showAll />} />
        <Route path="track" element={<TrackComplaintPage embedded />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="profile" element={<ProfilePage />} />
      </Routes>
    </DashboardLayout>
  );
}
