import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import {
  Bell,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  FileText,
  LayoutDashboard,
  Loader2,
  UserCircle,
  X,
} from 'lucide-react';
import { DashboardLayout, type SidebarNavItem } from '../../layouts/DashboardLayout';
import { apiRequest } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import type { Complaint, ComplaintDetailResponse, ComplaintStatus } from '../../types';
import {
  confidentialityLabel,
  formatBytes,
  formatDateShort,
  priorityColorClass,
  priorityLabel,
  statusColorClass,
} from '../../utils/formatters';
import { StatCardsSkeleton, TableSkeleton } from '../../components/Skeletons';
import { StatusTimeline } from '../../components/StatusTimeline';
import { NotificationsPage } from '../../pages/NotificationsPage';
import { ProfilePage } from '../../pages/ProfilePage';

const STAFF_NAV: SidebarNavItem[] = [
  { label: 'Dashboard', to: '/staff', icon: LayoutDashboard, matchExact: true },
  { label: 'Assigned Complaints', to: '/staff/assigned', icon: ClipboardList },
  { label: 'In Progress', to: '/staff/in-progress', icon: Clock },
  { label: 'Resolved', to: '/staff/resolved', icon: CheckCircle2 },
  { label: 'Notifications', to: '/staff/notifications', icon: Bell },
  { label: 'Profile', to: '/staff/profile', icon: UserCircle },
];

function StaffComplaintsWorkspace({ filterMode }: { filterMode: 'all' | 'assigned' | 'in_progress' | 'resolved' }) {
  const { showToast } = useToast();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDetail, setSelectedDetail] = useState<ComplaintDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [newStatus, setNewStatus] = useState<ComplaintStatus>('Under Review');
  const [remarks, setRemarks] = useState('');
  const [resolutionSummary, setResolutionSummary] = useState('');
  const [requestInfo, setRequestInfo] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<{ complaints: Complaint[] }>('/api/complaints?limit=100');
      setComplaints(data.complaints);
    } catch (err) {
      showToast('error', 'Failed to load assignments', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const stats = useMemo(() => {
    const total = complaints.length;
    const pending = complaints.filter((c) =>
      ['Assigned', 'Under Review'].includes(c.current_status)
    ).length;
    const inProgress = complaints.filter((c) => c.current_status === 'In Progress').length;
    const resolved = complaints.filter((c) =>
      ['Resolved', 'Closed'].includes(c.current_status)
    ).length;
    return { total, pending, inProgress, resolved };
  }, [complaints]);

  const visibleList = useMemo(() => {
    if (filterMode === 'in_progress') {
      return complaints.filter((c) => c.current_status === 'In Progress');
    }
    if (filterMode === 'resolved') {
      return complaints.filter((c) => ['Resolved', 'Closed'].includes(c.current_status));
    }
    if (filterMode === 'assigned') {
      return complaints.filter((c) => !['Resolved', 'Closed'].includes(c.current_status));
    }
    return complaints;
  }, [complaints, filterMode]);

  const openComplaint = async (id: string) => {
    setDetailLoading(true);
    try {
      const detail = await apiRequest<ComplaintDetailResponse>(`/api/complaints/${id}`);
      setSelectedDetail(detail);
      setNewStatus(detail.complaint.current_status);
      setRemarks('');
      setResolutionSummary(detail.complaint.resolution_summary || '');
      setRequestInfo(false);
    } catch (err) {
      showToast('error', 'Unable to open case', err instanceof Error ? err.message : undefined);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleStatusUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDetail) return;
    setSaving(true);
    try {
      await apiRequest(`/api/complaints/${selectedDetail.complaint.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          newStatus,
          remarks: remarks.trim(),
          resolutionSummary: newStatus === 'Resolved' ? resolutionSummary.trim() : undefined,
          requestInfo,
        }),
      });
      showToast('success', 'Case updated', `Status set to ${newStatus}.`);
      await Promise.all([loadList(), openComplaint(selectedDetail.complaint.id)]);
    } catch (err) {
      showToast('error', 'Update failed', err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {filterMode === 'all' && (
        <>
          {loading ? (
            <StatCardsSkeleton count={4} />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs text-slate-500">Total Assigned</p>
                <p className="font-display tabular-nums mt-2 text-3xl font-bold text-[#102A56] dark:text-white">
                  {stats.total}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs text-slate-500">Pending Review</p>
                <p className="font-display tabular-nums mt-2 text-3xl font-bold text-amber-600 dark:text-amber-400">
                  {stats.pending}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs text-slate-500">In Progress</p>
                <p className="font-display tabular-nums mt-2 text-3xl font-bold text-[#2563EB] dark:text-blue-400">
                  {stats.inProgress}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs text-slate-500">Resolved</p>
                <p className="font-display tabular-nums mt-2 text-3xl font-bold text-emerald-600 dark:text-emerald-400">
                  {stats.resolved}
                </p>
              </div>
            </div>
          )}
        </>
      )}

      {loading ? (
        <TableSkeleton rows={5} />
      ) : visibleList.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center dark:border-slate-800 dark:bg-slate-900">
          <ClipboardList className="mx-auto h-9 w-9 text-slate-300 dark:text-slate-600" />
          <p className="mt-3 text-sm font-semibold text-[#102A56] dark:text-slate-200">
            No assigned grievances in this view
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Complaints assigned to you by administrators will appear here.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-[#F5F7FC] text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3.5 font-semibold">Reference</th>
                <th className="px-5 py-3.5 font-semibold">Title &amp; Category</th>
                <th className="px-5 py-3.5 font-semibold">Student</th>
                <th className="px-5 py-3.5 font-semibold">Priority</th>
                <th className="px-5 py-3.5 font-semibold">Status</th>
                <th className="px-5 py-3.5 font-semibold">Submitted</th>
                <th className="px-5 py-3.5 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleList.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="font-mono px-5 py-4 font-semibold text-[#2563EB]">
                    {c.complaint_number}
                  </td>
                  <td className="max-w-xs px-5 py-4">
                    <p className="truncate font-semibold text-[#102A56] dark:text-slate-100">
                      {c.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">{c.category}</p>
                  </td>
                  <td className="px-5 py-4 text-slate-600 dark:text-slate-300">
                    {c.student_name}
                  </td>
                  <td className={`px-5 py-4 ${priorityColorClass(c.priority)}`}>
                    {priorityLabel(c.priority)}
                  </td>
                  <td className={`px-5 py-4 font-semibold ${statusColorClass(c.current_status)}`}>
                    {c.current_status}
                  </td>
                  <td className="tabular-nums px-5 py-4 text-slate-500">
                    {formatDateShort(c.created_at)}
                  </td>
                  <td className="px-5 py-4 text-right">
                    <button
                      type="button"
                      onClick={() => openComplaint(c.id)}
                      className="rounded-lg bg-[#102A56] px-3 py-1.5 font-semibold text-white hover:bg-[#193b75] dark:bg-[#2563EB]"
                    >
                      Review Case
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Case Review Drawer / Modal */}
      {(selectedDetail || detailLoading) && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/60"
        >
          <div className="h-full w-full max-w-2xl overflow-y-auto bg-white p-6 shadow-2xl dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
              <h3 className="font-display text-lg font-bold text-[#102A56] dark:text-white">
                {selectedDetail
                  ? `Case Review · ${selectedDetail.complaint.complaint_number}`
                  : 'Loading Case...'}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                aria-label="Close review panel"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {detailLoading || !selectedDetail ? (
              <div className="py-16 text-center">
                <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#2563EB]" />
              </div>
            ) : (
              <div className="mt-5 space-y-6">
                <div>
                  <h4 className="font-display text-base font-bold text-[#102A56] dark:text-white">
                    {selectedDetail.complaint.title}
                  </h4>
                  <p className="mt-1 text-xs text-slate-500">
                    {selectedDetail.complaint.category} ·{' '}
                    {confidentialityLabel(selectedDetail.complaint.confidentiality)} · Student:{' '}
                    {selectedDetail.complaint.student_name}
                  </p>
                  <p className="mt-3 rounded-xl bg-[#F5F7FC] p-4 text-sm leading-relaxed whitespace-pre-wrap text-slate-700 dark:bg-slate-950/60 dark:text-slate-300">
                    {selectedDetail.complaint.description}
                  </p>
                </div>

                {selectedDetail.attachments.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-slate-500">Authorized Attachments</p>
                    <div className="mt-2 space-y-2">
                      {selectedDetail.attachments.map((att) => (
                        <a
                          key={att.id}
                          href={att.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs hover:border-[#2563EB] dark:border-slate-700"
                        >
                          <span className="flex items-center gap-2 truncate font-medium">
                            <FileText className="h-4 w-4 text-[#2563EB]" />
                            {att.file_name} ({formatBytes(att.file_size)})
                          </span>
                          <Download className="h-4 w-4 text-slate-400" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                <form
                  onSubmit={handleStatusUpdate}
                  className="space-y-4 rounded-xl border border-slate-200 bg-[#F5F7FC] p-5 dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <h5 className="font-display text-sm font-bold text-[#102A56] dark:text-white">
                    Update Status &amp; Add Official Remarks
                  </h5>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        New Status
                      </label>
                      <select
                        value={newStatus}
                        onChange={(e) => setNewStatus(e.target.value as ComplaintStatus)}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                      >
                        <option value="Assigned">Assigned</option>
                        <option value="Under Review">Under Review</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Resolved">Resolved</option>
                        <option value="Closed">Closed</option>
                      </select>
                    </div>

                    <label className="flex items-center gap-2 pt-5 text-xs font-medium text-slate-700 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={requestInfo}
                        onChange={(e) => setRequestInfo(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-[#2563EB]"
                      />
                      Request additional info from student
                    </label>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Official Remarks <span className="text-rose-600">*</span>
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder="Document findings, action taken, or clarification requested..."
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>

                  {newStatus === 'Resolved' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Resolution Summary <span className="text-rose-600">*</span>
                      </label>
                      <textarea
                        required
                        rows={2}
                        value={resolutionSummary}
                        onChange={(e) => setResolutionSummary(e.target.value)}
                        placeholder="Final outcome and corrective measures completed..."
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={saving || !remarks.trim()}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
                    >
                      {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Save Status Update
                    </button>
                  </div>
                </form>

                <div>
                  <h5 className="font-display mb-3 text-sm font-bold text-[#102A56] dark:text-white">
                    Case History Timeline
                  </h5>
                  <StatusTimeline
                    currentStatus={selectedDetail.complaint.current_status}
                    history={selectedDetail.history}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function StaffDashboard() {
  return (
    <DashboardLayout
      title="Staff Investigation Portal"
      subtitle="Review assigned grievances, inspect evidence, and record official resolutions"
      navItems={STAFF_NAV}
    >
      <Routes>
        <Route index element={<StaffComplaintsWorkspace filterMode="all" />} />
        <Route path="assigned" element={<StaffComplaintsWorkspace filterMode="assigned" />} />
        <Route path="in-progress" element={<StaffComplaintsWorkspace filterMode="in_progress" />} />
        <Route path="resolved" element={<StaffComplaintsWorkspace filterMode="resolved" />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="profile" element={<ProfilePage />} />
      </Routes>
    </DashboardLayout>
  );
}
