import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { useNotifications } from '../hooks/useNotifications';
import { formatDateTime } from '../utils/formatters';

export function NotificationsPage() {
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotifications();
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="font-display text-lg font-bold text-[#102A56] dark:text-white">
            Notification History
          </h2>
          <p className="tabular-nums mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {unreadCount} unread updates
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={markAllAsRead}
            className="inline-flex items-center gap-2 rounded-lg bg-[#102A56] px-4 py-2 text-xs font-semibold text-white hover:bg-[#193b75] dark:bg-[#2563EB]"
          >
            <CheckCheck className="h-4 w-4" />
            Mark All Read
          </button>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <Bell className="h-8 w-8 text-slate-300 dark:text-slate-600" />
            <p className="mt-3 text-sm font-semibold text-[#102A56] dark:text-slate-200">
              No notifications yet
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Updates for grievance submissions, staff assignments, and resolutions will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`flex flex-wrap items-center justify-between gap-4 px-6 py-4 ${
                  n.is_read === 0 ? 'bg-blue-50/40 dark:bg-blue-950/20' : ''
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-[#102A56] dark:text-slate-100">
                      {n.title}
                    </h3>
                    {n.is_read === 0 && (
                      <span className="text-[11px] font-semibold text-[#2563EB]">· Unread</span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{n.message}</p>
                  <p className="tabular-nums mt-1 text-[11px] text-slate-400">
                    {formatDateTime(n.created_at)}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {n.is_read === 0 && (
                    <button
                      type="button"
                      onClick={() => markAsRead(n.id)}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                    >
                      Mark read
                    </button>
                  )}
                  {n.complaint_number && (
                    <button
                      type="button"
                      onClick={() => navigate(`/track/${n.complaint_number}`)}
                      className="rounded-lg bg-[#E9EEF6] px-3 py-1.5 text-xs font-semibold text-[#102A56] hover:bg-[#dce4f2] dark:bg-slate-800 dark:text-slate-100"
                    >
                      View Case
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
