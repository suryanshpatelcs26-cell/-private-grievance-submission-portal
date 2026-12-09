import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  FileText,
  Loader2,
  Lock,
  Search,
  Send,
  Shield,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../services/api';
import type { ComplaintDetailResponse } from '../types';
import {
  confidentialityLabel,
  formatBytes,
  formatDateTime,
  priorityColorClass,
  priorityLabel,
  statusColorClass,
} from '../utils/formatters';
import { StatusTimeline } from '../components/StatusTimeline';
import { TableSkeleton } from '../components/Skeletons';

export function TrackComplaintPage({ embedded = false }: { embedded?: boolean }) {
  const { complaintNumber: routeNumber } = useParams<{ complaintNumber?: string }>();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [queryInput, setQueryInput] = useState(routeNumber || '');
  const [detail, setDetail] = useState<ComplaintDetailResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [replyText, setReplyText] = useState('');
  const [submittingReply, setSubmittingReply] = useState(false);

  const fetchTracking = useCallback(
    async (num: string) => {
      if (!user) return;
      const cleaned = num.trim().toUpperCase();
      if (!cleaned) return;
      setLoading(true);
      setErrorMsg('');
      try {
        const data = await apiRequest<ComplaintDetailResponse>(
          `/api/complaints/track/${encodeURIComponent(cleaned)}`
        );
        setDetail(data);
      } catch (err) {
        setDetail(null);
        setErrorMsg(err instanceof Error ? err.message : 'Unable to locate grievance.');
      } finally {
        setLoading(false);
      }
    },
    [user]
  );

  useEffect(() => {
    if (routeNumber && user) {
      setQueryInput(routeNumber);
      fetchTracking(routeNumber);
    }
  }, [routeNumber, user, fetchTracking]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = queryInput.trim().toUpperCase();
    if (!cleaned) return;
    if (!embedded) {
      navigate(`/track/${encodeURIComponent(cleaned)}`);
    } else {
      fetchTracking(cleaned);
    }
  };

  const handleStudentReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !replyText.trim()) return;
    setSubmittingReply(true);
    try {
      await apiRequest(`/api/complaints/${detail.complaint.id}/student-reply`, {
        method: 'POST',
        body: JSON.stringify({ remarks: replyText.trim() }),
      });
      setReplyText('');
      showToast('success', 'Follow-up submitted', 'Your clarification has been added to the timeline.');
      await fetchTracking(detail.complaint.complaint_number);
    } catch (err) {
      showToast('error', 'Failed to send reply', err instanceof Error ? err.message : undefined);
    } finally {
      setSubmittingReply(false);
    }
  };

  const backTarget =
    user?.role === 'admin'
      ? '/admin'
      : user?.role === 'staff'
        ? '/staff'
        : user
          ? '/student'
          : '/';

  const content = (
    <div className="mx-auto max-w-5xl space-y-6">
      {!embedded && (
        <div className="flex items-center justify-between gap-4">
          <Link
            to={backTarget}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#2563EB] dark:text-slate-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {user ? 'Return to Dashboard' : 'Back to Home'}
          </Link>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-xl font-bold text-[#102A56] dark:text-white">
          Track Grievance Status
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Enter your unique reference number (e.g. GRV-2026-0001) to view real-time milestones and
          official remarks.
        </p>

        {!user ? (
          <div className="mt-5 flex flex-col items-start justify-between gap-4 rounded-xl border border-slate-200 bg-[#F5F7FC] p-5 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-start gap-3">
              <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[#2563EB]" />
              <div>
                <p className="text-sm font-semibold text-[#102A56] dark:text-slate-100">
                  Authentication Required for Private Tracking
                </p>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                  To protect student privacy, grievance timelines are only accessible to the
                  authenticated owner, assigned staff, or administrators.
                </p>
              </div>
            </div>
            <Link
              to="/login"
              className="shrink-0 rounded-lg bg-[#102A56] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1a3e7d] dark:bg-[#2563EB]"
            >
              Sign In to Track
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSearch} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
                placeholder="GRV-2026-0001"
                className="font-mono w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-4 pl-10 text-sm text-[#102A56] uppercase focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#102A56] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#193b75] disabled:opacity-60 dark:bg-[#2563EB]"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Track Complaint
            </button>
          </form>
        )}
      </div>

      {loading && <TableSkeleton rows={4} />}

      {errorMsg && !loading && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {detail && !loading && (
        <div className="space-y-6">
          {/* Complaint Overview */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5 dark:border-slate-800">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono font-semibold text-[#2563EB] dark:text-blue-400">
                    {detail.complaint.complaint_number}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{detail.complaint.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    Submitted {formatDateTime(detail.complaint.created_at)}
                  </span>
                </div>
                <h3 className="font-display mt-2 text-xl font-bold text-[#102A56] dark:text-white">
                  {detail.complaint.title}
                </h3>
              </div>

              <div className="text-right">
                <span
                  className={`font-display text-sm font-bold ${statusColorClass(
                    detail.complaint.current_status
                  )}`}
                >
                  {detail.complaint.current_status}
                </span>
                <p className={`mt-0.5 text-xs ${priorityColorClass(detail.complaint.priority)}`}>
                  Priority: {priorityLabel(detail.complaint.priority)}
                </p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Assigned Department</p>
                <p className="mt-0.5 font-semibold text-[#102A56] dark:text-slate-100">
                  {detail.complaint.department_name}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Assigned Staff</p>
                <p className="mt-0.5 font-semibold text-[#102A56] dark:text-slate-100">
                  {detail.complaint.assigned_staff_name || 'Pending assignment'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Confidentiality Mode</p>
                <p className="mt-0.5 inline-flex items-center gap-1.5 font-semibold text-[#102A56] dark:text-slate-100">
                  <Shield className="h-3.5 w-3.5 text-[#D6AD55]" />
                  {confidentialityLabel(detail.complaint.confidentiality)}
                </p>
              </div>
            </div>

            <div className="mt-5 rounded-xl bg-[#F5F7FC] p-4 dark:bg-slate-950/60">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Grievance Description
              </p>
              <p className="mt-1.5 text-sm leading-relaxed whitespace-pre-wrap text-slate-700 dark:text-slate-300">
                {detail.complaint.description}
              </p>
            </div>

            {detail.complaint.resolution_summary && (
              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900 dark:bg-emerald-950/30">
                <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                  Official Resolution Summary
                </p>
                <p className="mt-1 text-sm text-emerald-900 dark:text-emerald-100">
                  {detail.complaint.resolution_summary}
                </p>
              </div>
            )}

            {detail.attachments.length > 0 && (
              <div className="mt-5">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Authorized Supporting Documents
                </p>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {detail.attachments.map((att) => (
                    <a
                      key={att.id}
                      href={att.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs transition-colors hover:border-[#2563EB] dark:border-slate-700 dark:bg-slate-800"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <FileText className="h-4 w-4 shrink-0 text-[#2563EB]" />
                        <div className="min-w-0">
                          <p className="truncate font-medium text-[#102A56] dark:text-slate-100">
                            {att.file_name}
                          </p>
                          <p className="tabular-nums text-[11px] text-slate-500">
                            {formatBytes(att.file_size)}
                          </p>
                        </div>
                      </div>
                      <Download className="h-4 w-4 shrink-0 text-slate-400" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Interactive 7-stage vertical timeline */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display mb-5 text-lg font-bold text-[#102A56] dark:text-white">
              Real-Time Status Timeline
            </h3>
            <StatusTimeline
              currentStatus={detail.complaint.current_status}
              history={detail.history}
            />

            {user?.role === 'student' &&
              detail.complaint.student_id === user.id &&
              detail.complaint.current_status !== 'Closed' && (
                <form
                  onSubmit={handleStudentReply}
                  className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800"
                >
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Add Clarification or Follow-Up Note
                  </label>
                  <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Provide additional context requested by assigned staff..."
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#102A56] focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                    <button
                      type="submit"
                      disabled={submittingReply || replyText.trim().length < 3}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
                    >
                      {submittingReply ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                      Submit Note
                    </button>
                  </div>
                </form>
              )}
          </div>
        </div>
      )}
    </div>
  );

  if (embedded) return content;

  return (
    <div className="min-h-screen bg-[#F5F7FC] px-4 py-8 sm:px-8 dark:bg-[#091122]">{content}</div>
  );
}
