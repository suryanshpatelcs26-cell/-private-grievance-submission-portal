import type { ComplaintPriority, ComplaintStatus, ConfidentialityMode } from '../types';

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(d);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function statusColorClass(status: ComplaintStatus): string {
  switch (status) {
    case 'Submitted':
      return 'text-slate-700 dark:text-slate-300';
    case 'Acknowledged':
      return 'text-[#2563EB] dark:text-blue-400';
    case 'Assigned':
      return 'text-indigo-700 dark:text-indigo-400';
    case 'Under Review':
      return 'text-amber-700 dark:text-amber-400';
    case 'In Progress':
      return 'text-sky-700 dark:text-sky-400';
    case 'Resolved':
      return 'text-emerald-700 dark:text-emerald-400';
    case 'Closed':
      return 'text-slate-600 dark:text-slate-400';
    default:
      return 'text-slate-700 dark:text-slate-300';
  }
}

export function priorityLabel(priority: ComplaintPriority): string {
  return priority.charAt(0).toUpperCase() + priority.slice(1);
}

export function priorityColorClass(priority: ComplaintPriority): string {
  switch (priority) {
    case 'urgent':
      return 'text-rose-700 dark:text-rose-400 font-semibold';
    case 'high':
      return 'text-amber-700 dark:text-amber-400 font-semibold';
    case 'medium':
      return 'text-[#2563EB] dark:text-blue-400 font-medium';
    default:
      return 'text-slate-600 dark:text-slate-400';
  }
}

export function confidentialityLabel(mode: ConfidentialityMode): string {
  switch (mode) {
    case 'anonymous_to_staff':
      return 'Anonymous to Staff';
    case 'restricted':
      return 'Restricted Ethics Review';
    default:
      return 'Standard Confidential';
  }
}
