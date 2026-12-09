import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  FileUp,
  Loader2,
  Printer,
  Shield,
  Trash2,
} from 'lucide-react';
import { apiRequest } from '../services/api';
import { useToast } from '../context/ToastContext';
import type {
  AcknowledgementReceipt,
  Category,
  ComplaintPriority,
  ConfidentialityMode,
  Department,
} from '../types';
import { confidentialityLabel, formatBytes, formatDateTime, priorityLabel } from '../utils/formatters';

const MAX_FILES = 5;
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'text/plain',
]);

export function SubmitComplaintPage() {
  const { showToast } = useToast();

  const [categories, setCategories] = useState<Category[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<ComplaintPriority>('medium');
  const [confidentiality, setConfidentiality] = useState<ConfidentialityMode>('confidential');
  const [files, setFiles] = useState<File[]>([]);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [receipt, setReceipt] = useState<AcknowledgementReceipt | null>(null);

  useEffect(() => {
    Promise.all([
      apiRequest<{ categories: Category[] }>('/api/categories'),
      apiRequest<{ departments: Department[] }>('/api/departments'),
    ])
      .then(([catRes, deptRes]) => {
        setCategories(catRes.categories);
        setDepartments(deptRes.departments);
        if (catRes.categories.length > 0) {
          setCategory(catRes.categories[0].name);
          if (catRes.categories[0].default_department_id) {
            setDepartmentId(catRes.categories[0].default_department_id);
          } else if (deptRes.departments.length > 0) {
            setDepartmentId(deptRes.departments[0].id);
          }
        }
      })
      .catch(() => {
        setErrorMsg('Unable to load categories and departments.');
      });
  }, []);

  const handleCategoryChange = (nextCategory: string) => {
    setCategory(nextCategory);
    const matched = categories.find((c) => c.name === nextCategory);
    if (matched?.default_department_id) {
      setDepartmentId(matched.default_department_id);
    }
  };

  const handleFilePick = (selected: FileList | null) => {
    if (!selected) return;
    setErrorMsg('');
    const incoming = Array.from(selected);
    const valid: File[] = [];

    for (const f of incoming) {
      if (!ALLOWED_TYPES.has(f.type)) {
        setErrorMsg(`Unsupported file "${f.name}". Allowed: JPG, PNG, WebP, PDF, TXT.`);
        continue;
      }
      if (f.size > MAX_FILE_SIZE) {
        setErrorMsg(`File "${f.name}" exceeds the 5 MB limit.`);
        continue;
      }
      valid.push(f);
    }

    setFiles((prev) => [...prev, ...valid].slice(0, MAX_FILES));
  };

  const removeFile = (idx: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handlePreSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (title.trim().length < 5) {
      setErrorMsg('Complaint title must be at least 5 characters.');
      return;
    }
    if (description.trim().length < 20) {
      setErrorMsg('Please provide at least 20 characters describing the issue.');
      return;
    }
    setConfirmOpen(true);
  };

  const handleConfirmSubmit = async () => {
    setSubmitting(true);
    setErrorMsg('');
    try {
      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('category', category);
      formData.append('departmentId', departmentId);
      formData.append('description', description.trim());
      formData.append('priority', priority);
      formData.append('confidentiality', confidentiality);
      for (const f of files) {
        formData.append('attachments', f);
      }

      const res = await apiRequest<{ acknowledgement: AcknowledgementReceipt }>('/api/complaints', {
        method: 'POST',
        body: formData,
      });

      setReceipt(res.acknowledgement);
      setConfirmOpen(false);
      showToast(
        'success',
        'Grievance Submitted',
        `Reference ${res.acknowledgement.complaint_number} issued.`
      );
    } catch (err) {
      setConfirmOpen(false);
      setErrorMsg(err instanceof Error ? err.message : 'Failed to submit grievance.');
      showToast('error', 'Submission failed', err instanceof Error ? err.message : undefined);
    } finally {
      setSubmitting(false);
    }
  };

  const downloadReceiptDocument = () => {
    if (!receipt) return;
    window.print();
  };

  if (receipt) {
    return (
      <div className="mx-auto max-w-2xl">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Official Acknowledgement Receipt
              </p>
              <h2 className="font-display text-2xl font-bold text-[#102A56] dark:text-white">
                Grievance Logged &amp; Acknowledged
              </h2>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-[#F5F7FC] p-5 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-950/60">
            <div>
              <p className="text-xs text-slate-500">Unique Complaint ID</p>
              <p className="font-mono mt-0.5 text-lg font-bold text-[#2563EB]">
                {receipt.complaint_number}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Initial Status</p>
              <p className="mt-0.5 text-sm font-bold text-emerald-700 dark:text-emerald-400">
                {receipt.current_status}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Student Reference</p>
              <p className="font-mono mt-0.5 text-sm font-medium text-[#102A56] dark:text-slate-200">
                {receipt.student_reference}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Submission Date &amp; Time</p>
              <p className="tabular-nums mt-0.5 text-sm font-medium text-[#102A56] dark:text-slate-200">
                {formatDateTime(receipt.created_at)}
              </p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-xs text-slate-500">Complaint Title</p>
              <p className="mt-0.5 text-sm font-semibold text-[#102A56] dark:text-slate-100">
                {receipt.title}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Category</p>
              <p className="mt-0.5 text-sm text-[#102A56] dark:text-slate-200">{receipt.category}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Assigned Queue</p>
              <p className="mt-0.5 text-sm text-[#102A56] dark:text-slate-200">
                {receipt.department_name}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Priority</p>
              <p className="mt-0.5 text-sm text-[#102A56] dark:text-slate-200">
                {priorityLabel(receipt.priority)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Confidentiality</p>
              <p className="mt-0.5 text-sm text-[#102A56] dark:text-slate-200">
                {confidentialityLabel(receipt.confidentiality)}
              </p>
            </div>
          </div>

          <div className="no-print mt-6 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={downloadReceiptDocument}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#102A56] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <Printer className="h-4 w-4" />
              Download / Print Acknowledgement PDF
            </button>

            <div className="flex items-center gap-2.5">
              <Link
                to={`/track/${receipt.complaint_number}`}
                className="rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500"
              >
                Track Timeline
              </Link>
              <Link
                to="/student"
                className="rounded-lg bg-[#102A56] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#193b75]"
              >
                My Dashboard
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-5 dark:border-slate-800">
          <div>
            <h2 className="font-display text-xl font-bold text-[#102A56] dark:text-white">
              Submit Private Grievance
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Your submission is encrypted in transit and accessible only to authorized reviewers.
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#B48428] dark:text-[#D6AD55]">
            <Shield className="h-4 w-4" />
            Protected Intake
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mt-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300"
          >
            {errorMsg}
          </div>
        )}

        <form onSubmit={handlePreSubmit} className="mt-6 space-y-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Complaint Title <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              required
              minLength={5}
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Concise summary of the grievance"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#102A56] focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Complaint Category <span className="text-rose-600">*</span>
              </label>
              <select
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value)}
                required
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#102A56] focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Department <span className="text-rose-600">*</span>
              </label>
              <select
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                required
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#102A56] focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.department_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Priority Level <span className="text-rose-600">*</span>
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as ComplaintPriority)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#102A56] focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Confidentiality Mode <span className="text-rose-600">*</span>
              </label>
              <select
                value={confidentiality}
                onChange={(e) => setConfidentiality(e.target.value as ConfidentialityMode)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#102A56] focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="confidential">Standard Confidential (Admin &amp; Assigned Staff)</option>
                <option value="anonymous_to_staff">Anonymous to Assigned Staff</option>
                <option value="restricted">Restricted Ethics Committee Only</option>
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Detailed Description <span className="text-rose-600">*</span>
              </label>
              <span className="tabular-nums text-[11px] text-slate-400">
                {description.length} / 5000
              </span>
            </div>
            <textarea
              required
              minLength={20}
              maxLength={5000}
              rows={6}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Include relevant dates, locations, involved department or process, and what resolution you seek..."
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#102A56] focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Supporting Documents or Images (Optional, up to 5 files, max 5 MB each)
            </label>
            <label className="mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-[#F5F7FC] px-4 py-6 text-center transition-colors hover:border-[#2563EB] dark:border-slate-700 dark:bg-slate-950/50">
              <FileUp className="h-6 w-6 text-[#2563EB]" />
              <span className="mt-2 text-xs font-semibold text-[#102A56] dark:text-slate-200">
                Click to attach JPG, PNG, WebP, PDF, or TXT files
              </span>
              <input
                type="file"
                multiple
                accept=".jpg,.jpeg,.png,.webp,.pdf,.txt"
                onChange={(e) => handleFilePick(e.target.files)}
                className="sr-only"
              />
            </label>

            {files.length > 0 && (
              <ul className="mt-3 space-y-2">
                {files.map((f, idx) => (
                  <li
                    key={`${f.name}-${idx}`}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#102A56] dark:text-slate-100">
                        {f.name}
                      </p>
                      <p className="tabular-nums text-[11px] text-slate-500">{formatBytes(f.size)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFile(idx)}
                      aria-label={`Remove ${f.name}`}
                      className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-5 dark:border-slate-800">
            <button
              type="submit"
              className="rounded-xl bg-[#102A56] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#193b75] dark:bg-[#2563EB] dark:hover:bg-blue-500"
            >
              Review &amp; Submit Grievance
            </button>
          </div>
        </form>
      </div>

      {/* Confirmation Modal */}
      {confirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-lg font-bold text-[#102A56] dark:text-white">
              Confirm Grievance Submission
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Once submitted, your grievance will be logged with a permanent reference number and
              routed to <span className="font-semibold">{category}</span>.
            </p>
            <div className="mt-4 rounded-xl bg-[#F5F7FC] p-3.5 text-xs dark:bg-slate-800">
              <p className="font-semibold text-[#102A56] dark:text-slate-100">{title}</p>
              <p className="mt-1 text-slate-500 dark:text-slate-400">
                Confidentiality: {confidentialityLabel(confidentiality)} · Attachments:{' '}
                {files.length}
              </p>
            </div>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                Edit Details
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmSubmit}
                className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Confirm &amp; Submit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
