import React from 'react';
import { Check, Clock } from 'lucide-react';
import type { ComplaintStatus, StatusHistoryEntry } from '../types';
import { formatDateTime } from '../utils/formatters';

const ORDERED_STAGES: Array<{ status: ComplaintStatus; label: string; description: string }> = [
  {
    status: 'Submitted',
    label: '1. Submitted',
    description: 'Grievance securely encrypted and filed by student.',
  },
  {
    status: 'Acknowledged',
    label: '2. Acknowledged',
    description: 'Unique reference number issued and receipt confirmed.',
  },
  {
    status: 'Assigned',
    label: '3. Assigned to Staff',
    description: 'Routed to an authorized departmental staff reviewer.',
  },
  {
    status: 'Under Review',
    label: '4. Under Review',
    description: 'Evidence, documents, and context under initial assessment.',
  },
  {
    status: 'In Progress',
    label: '5. In Progress',
    description: 'Active investigation or corrective action underway.',
  },
  {
    status: 'Resolved',
    label: '6. Resolved',
    description: 'Official resolution issued with staff remarks.',
  },
  {
    status: 'Closed',
    label: '7. Closed',
    description: 'Case concluded and archived in institutional records.',
  },
];

interface StatusTimelineProps {
  currentStatus: ComplaintStatus;
  history: StatusHistoryEntry[];
}

export function StatusTimeline({ currentStatus, history }: StatusTimelineProps) {
  const currentIdx = ORDERED_STAGES.findIndex((s) => s.status === currentStatus);

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        {ORDERED_STAGES.map((stage, index) => {
          const matchingEvents = history.filter((h) => h.new_status === stage.status);
          const isCompleted = index < currentIdx || (index === currentIdx && currentStatus === 'Closed');
          const isCurrent = index === currentIdx && currentStatus !== 'Closed';

          return (
            <div key={stage.status} className="relative flex gap-4">
              {index < ORDERED_STAGES.length - 1 && (
                <div
                  className={`absolute top-8 bottom-[-18px] left-4 w-px ${
                    isCompleted
                      ? 'bg-emerald-500/60 dark:bg-emerald-500/40'
                      : 'bg-slate-200 dark:bg-slate-800'
                  }`}
                  aria-hidden="true"
                />
              )}

              <div
                className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${
                  isCompleted
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : isCurrent
                      ? 'border-[#2563EB] bg-[#2563EB] text-white ring-4 ring-blue-100 dark:ring-blue-950'
                      : 'border-slate-300 bg-white text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-500'
                }`}
              >
                {isCompleted ? <Check className="h-4 w-4" /> : index + 1}
              </div>

              <div
                className={`flex-1 rounded-xl border p-4 transition-colors ${
                  isCurrent
                    ? 'border-[#2563EB]/40 bg-blue-50/40 dark:border-blue-800 dark:bg-blue-950/20'
                    : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-display text-sm font-semibold text-[#102A56] dark:text-slate-100">
                    {stage.label}
                  </h4>
                  <span className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
                    {matchingEvents.length > 0
                      ? formatDateTime(matchingEvents[matchingEvents.length - 1].created_at)
                      : isCurrent
                        ? 'Current Stage'
                        : 'Pending'}
                  </span>
                </div>

                {matchingEvents.length === 0 ? (
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {stage.description}
                  </p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {matchingEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="rounded-lg border border-slate-100 bg-[#F5F7FC] p-3 text-xs dark:border-slate-800 dark:bg-slate-950/60"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-slate-500 dark:text-slate-400">
                          <span className="font-medium text-[#102A56] dark:text-slate-200">
                            {ev.updated_by_name} · {ev.updated_by_role.toUpperCase()}
                          </span>
                          <span className="tabular-nums inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {formatDateTime(ev.created_at)}
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-300">
                          {ev.remarks}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
