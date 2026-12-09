import React, { useCallback, useEffect, useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Building2,
  ClipboardList,
  FolderTree,
  GraduationCap,
  LayoutDashboard,
  Loader2,
  Plus,
  Search,
  Settings,
  Tags,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { DashboardLayout, type SidebarNavItem } from '../../layouts/DashboardLayout';
import { apiRequest } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import type {
  AdminStats,
  AuditLogEntry,
  Category,
  Complaint,
  Department,
  UserProfile,
} from '../../types';
import {
  formatDateShort,
  formatDateTime,
  priorityColorClass,
  priorityLabel,
  statusColorClass,
} from '../../utils/formatters';
import { StatCardsSkeleton, TableSkeleton } from '../../components/Skeletons';
import { NotificationsPage } from '../../pages/NotificationsPage';
import { ProfilePage } from '../../pages/ProfilePage';

const ADMIN_NAV: SidebarNavItem[] = [
  { label: 'Dashboard', to: '/admin', icon: LayoutDashboard, matchExact: true },
  { label: 'All Complaints', to: '/admin/complaints', icon: ClipboardList },
  { label: 'Assign Complaints', to: '/admin/assign', icon: UserCheck },
  { label: 'Staff Management', to: '/admin/staff', icon: Users },
  { label: 'Student Management', to: '/admin/students', icon: GraduationCap },
  { label: 'Departments', to: '/admin/departments', icon: Building2 },
  { label: 'Categories', to: '/admin/categories', icon: Tags },
  { label: 'Reports & Analytics', to: '/admin/reports', icon: BarChart3 },
  { label: 'Notifications', to: '/admin/notifications', icon: Bell },
  { label: 'Settings', to: '/admin/settings', icon: Settings },
];

function AdminComplaintsView({ unassignedOnly = false }: { unassignedOnly?: boolean }) {
  const { showToast } = useToast();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [staffList, setStaffList] = useState<UserProfile[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sortBy, setSortBy] = useState<'created_at' | 'priority' | 'updated_at'>('created_at');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [assignModal, setAssignModal] = useState<Complaint | null>(null);
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [selectedDeptId, setSelectedDeptId] = useState('');
  const [assignNotes, setAssignNotes] = useState('');
  const [assigning, setAssigning] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: '15',
        sortBy,
        sortDir: 'desc',
      });
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter) qs.set('status', statusFilter);
      if (priorityFilter) qs.set('priority', priorityFilter);
      if (categoryFilter) qs.set('category', categoryFilter);

      const [compRes, usersRes, deptRes, catRes] = await Promise.all([
        apiRequest<{ complaints: Complaint[]; pagination: { totalPages: number } }>(
          `/api/complaints?${qs.toString()}`
        ),
        apiRequest<{ users: UserProfile[] }>('/api/admin/users?role=staff'),
        apiRequest<{ departments: Department[] }>('/api/departments'),
        apiRequest<{ categories: Category[] }>('/api/categories'),
      ]);

      const rows = unassignedOnly
        ? compRes.complaints.filter((c) => !c.assigned_staff_id)
        : compRes.complaints;
      setComplaints(rows);
      setTotalPages(compRes.pagination.totalPages);
      setStaffList(usersRes.users.filter((u) => u.account_status === 'active'));
      setDepartments(deptRes.departments);
      setCategories(catRes.categories);
    } catch (err) {
      showToast('error', 'Failed to load complaints', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, priorityFilter, categoryFilter, sortBy, unassignedOnly, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openAssign = (c: Complaint) => {
    setAssignModal(c);
    setSelectedDeptId(c.department_id);
    setSelectedStaffId(c.assigned_staff_id || '');
    setAssignNotes('');
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignModal || !selectedStaffId) return;
    setAssigning(true);
    try {
      await apiRequest(`/api/complaints/${assignModal.id}/assign`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: selectedStaffId,
          departmentId: selectedDeptId,
          notes: assignNotes.trim(),
        }),
      });
      showToast('success', 'Staff assigned', `Updated ${assignModal.complaint_number}.`);
      setAssignModal(null);
      await loadData();
    } catch (err) {
      showToast('error', 'Assignment failed', err instanceof Error ? err.message : undefined);
    } finally {
      setAssigning(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-[#102A56] dark:text-white">
            {unassignedOnly ? 'Assign Incoming Complaints' : 'All Institutional Complaints'}
          </h2>
          <p className="text-xs text-slate-500">
            Search, filter, sort, and assign grievances to authorized department staff.
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative lg:col-span-2">
          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search ID, title, or category..."
            className="w-full rounded-lg border border-slate-200 bg-[#F5F7FC] py-2 pr-3 pl-9 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value);
          }}
          className="rounded-lg border border-slate-200 bg-[#F5F7FC] px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="">All Statuses</option>
          <option value="Acknowledged">Acknowledged</option>
          <option value="Assigned">Assigned</option>
          <option value="Under Review">Under Review</option>
          <option value="In Progress">In Progress</option>
          <option value="Resolved">Resolved</option>
          <option value="Closed">Closed</option>
        </select>
        <select
          value={priorityFilter}
          onChange={(e) => {
            setPage(1);
            setPriorityFilter(e.target.value);
          }}
          className="rounded-lg border border-slate-200 bg-[#F5F7FC] px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="">All Priorities</option>
          <option value="urgent">Urgent</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          className="rounded-lg border border-slate-200 bg-[#F5F7FC] px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="created_at">Sort: Newest First</option>
          <option value="priority">Sort: Highest Priority</option>
          <option value="updated_at">Sort: Recently Updated</option>
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => {
            setPage(1);
            setCategoryFilter(e.target.value);
          }}
          className="rounded-lg border border-slate-200 bg-[#F5F7FC] px-3 py-2 text-xs sm:col-span-2 lg:col-span-5 dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.name}>
              {cat.name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <TableSkeleton rows={6} />
      ) : complaints.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          No complaints match the current filter criteria.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full min-w-[880px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-[#F5F7FC] text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3.5 font-semibold">Complaint ID</th>
                <th className="px-4 py-3.5 font-semibold">Title &amp; Category</th>
                <th className="px-4 py-3.5 font-semibold">Submitted</th>
                <th className="px-4 py-3.5 font-semibold">Priority</th>
                <th className="px-4 py-3.5 font-semibold">Status</th>
                <th className="px-4 py-3.5 font-semibold">Assignment</th>
                <th className="px-4 py-3.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {complaints.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="font-mono px-4 py-3.5 font-semibold text-[#2563EB]">
                    {c.complaint_number}
                  </td>
                  <td className="max-w-xs px-4 py-3.5">
                    <p className="truncate font-semibold text-[#102A56] dark:text-slate-100">
                      {c.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {c.category} · {c.department_name}
                    </p>
                  </td>
                  <td className="tabular-nums px-4 py-3.5 text-slate-500">
                    {formatDateShort(c.created_at)}
                  </td>
                  <td className={`px-4 py-3.5 ${priorityColorClass(c.priority)}`}>
                    {priorityLabel(c.priority)}
                  </td>
                  <td className={`px-4 py-3.5 font-semibold ${statusColorClass(c.current_status)}`}>
                    {c.current_status}
                  </td>
                  <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">
                    {c.assigned_staff_name || 'Unassigned'}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openAssign(c)}
                        className="rounded-lg bg-[#102A56] px-3 py-1.5 font-semibold text-white hover:bg-[#193b75] dark:bg-[#2563EB]"
                      >
                        {c.assigned_staff_id ? 'Reassign' : 'Assign'}
                      </button>
                      <Link
                        to={`/track/${c.complaint_number}`}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:border-[#2563EB] dark:border-slate-700 dark:text-slate-200"
                      >
                        View
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span className="tabular-nums">
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Assign Modal */}
      {assignModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#102A56] dark:text-white">
                Assign Staff · {assignModal.complaint_number}
              </h3>
              <button
                type="button"
                onClick={() => setAssignModal(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAssignSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Department
                </label>
                <select
                  value={selectedDeptId}
                  onChange={(e) => setSelectedDeptId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.department_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Staff Member <span className="text-rose-600">*</span>
                </label>
                {staffList.length === 0 ? (
                  <p className="mt-1 rounded-lg bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                    No active staff accounts exist yet. Create a staff account under Staff
                    Management first.
                  </p>
                ) : (
                  <select
                    required
                    value={selectedStaffId}
                    onChange={(e) => setSelectedStaffId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="">Select staff member...</option>
                    {staffList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.full_name} ({s.department_name || 'General'})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Assignment Notes
                </label>
                <textarea
                  rows={3}
                  value={assignNotes}
                  onChange={(e) => setAssignNotes(e.target.value)}
                  placeholder="Instructions or priority context for the assigned staff member..."
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAssignModal(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={assigning || !selectedStaffId}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
                >
                  {assigning && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Confirm Assignment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function AdminOverview() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<AdminStats>('/api/admin/stats')
      .then(setStats)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      {loading || !stats ? (
        <StatCardsSkeleton count={4} />
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-7">
          {[
            { label: 'Total Complaints', value: stats.summary.totalComplaints, cls: 'text-[#102A56] dark:text-white' },
            { label: 'New', value: stats.summary.newComplaints, cls: 'text-[#2563EB]' },
            { label: 'Pending', value: stats.summary.pendingComplaints, cls: 'text-amber-600' },
            { label: 'In Progress', value: stats.summary.inProgressComplaints, cls: 'text-sky-600' },
            { label: 'Resolved', value: stats.summary.resolvedComplaints, cls: 'text-emerald-600' },
            { label: 'Total Students', value: stats.summary.totalStudents, cls: 'text-[#102A56] dark:text-slate-100' },
            { label: 'Total Staff', value: stats.summary.totalStaff, cls: 'text-[#D6AD55]' },
          ].map((card) => (
            <div
              key={card.label}
              className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {card.label}
              </p>
              <p className={`font-display tabular-nums mt-2 text-2xl font-bold ${card.cls}`}>
                {card.value}
              </p>
            </div>
          ))}
        </div>
      )}

      <AdminComplaintsView />
    </div>
  );
}

function AdminUsersView({ role }: { role: 'staff' | 'student' }) {
  const { showToast } = useToast();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [uRes, dRes] = await Promise.all([
        apiRequest<{ users: UserProfile[] }>(`/api/admin/users?role=${role}`),
        apiRequest<{ departments: Department[] }>('/api/departments'),
      ]);
      setUsers(uRes.users);
      setDepartments(dRes.departments);
      if (!departmentId && dRes.departments.length > 0) {
        setDepartmentId(dRes.departments[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [role, departmentId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await apiRequest('/api/admin/staff', {
        method: 'POST',
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
          departmentId,
        }),
      });
      setFullName('');
      setEmail('');
      setPassword('');
      showToast('success', 'Staff created', 'Staff member can now sign in with their credentials.');
      await load();
    } catch (err) {
      showToast('error', 'Failed to create staff', err instanceof Error ? err.message : undefined);
    } finally {
      setCreating(false);
    }
  };

  const toggleStatus = async (u: UserProfile) => {
    const next = u.account_status === 'active' ? 'suspended' : 'active';
    try {
      await apiRequest(`/api/admin/users/${u.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ accountStatus: next }),
      });
      showToast('success', 'Account updated', `${u.full_name} is now ${next}.`);
      await load();
    } catch (err) {
      showToast('error', 'Action failed', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <div className="space-y-6">
      {role === 'staff' && (
        <form
          onSubmit={handleCreateStaff}
          className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center gap-2">
            <UserPlus className="h-4.5 w-4.5 text-[#2563EB]" />
            <h3 className="font-display text-base font-bold text-[#102A56] dark:text-white">
              Add Authorized Staff Member
            </h3>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Staff Full Name"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="staff@college.edu"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Temporary Password (8+ chars)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <select
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.department_name}
                </option>
              ))}
            </select>
          </div>
          <div className="mt-4 flex justify-end">
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-2 rounded-lg bg-[#102A56] px-4 py-2 text-xs font-semibold text-white hover:bg-[#193b75] dark:bg-[#2563EB]"
            >
              {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Create Staff Account
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <TableSkeleton rows={4} />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-[#F5F7FC] text-slate-500 dark:border-slate-800 dark:bg-slate-950/50">
              <tr>
                <th className="px-5 py-3.5 font-semibold">Name</th>
                <th className="px-5 py-3.5 font-semibold">Email</th>
                <th className="px-5 py-3.5 font-semibold">
                  {role === 'staff' ? 'Department' : 'Student ID'}
                </th>
                <th className="px-5 py-3.5 font-semibold">
                  {role === 'staff' ? 'Active Cases' : 'Complaints'}
                </th>
                <th className="px-5 py-3.5 font-semibold">Status</th>
                <th className="px-5 py-3.5 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                    No {role} accounts registered yet.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-5 py-3.5 font-semibold text-[#102A56] dark:text-slate-100">
                      {u.full_name}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">{u.email}</td>
                    <td className="font-mono px-5 py-3.5 text-slate-600 dark:text-slate-300">
                      {role === 'staff' ? u.department_name || '—' : u.student_id || '—'}
                    </td>
                    <td className="tabular-nums px-5 py-3.5">
                      {role === 'staff' ? u.active_assignments ?? 0 : u.submitted_complaints ?? 0}
                    </td>
                    <td
                      className={`px-5 py-3.5 font-semibold capitalize ${
                        u.account_status === 'active'
                          ? 'text-emerald-600'
                          : 'text-rose-600'
                      }`}
                    >
                      {u.account_status}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => toggleStatus(u)}
                        className="rounded-lg border border-slate-200 px-3 py-1 font-semibold text-slate-700 hover:border-[#2563EB] dark:border-slate-700 dark:text-slate-200"
                      >
                        {u.account_status === 'active' ? 'Suspend' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function AdminDepartmentsView() {
  const { showToast } = useToast();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');

  const load = useCallback(async () => {
    const res = await apiRequest<{ departments: Department[] }>('/api/departments');
    setDepartments(res.departments);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/departments', {
        method: 'POST',
        body: JSON.stringify({ departmentName: name.trim(), description: desc.trim() }),
      });
      setName('');
      setDesc('');
      showToast('success', 'Department added');
      await load();
    } catch (err) {
      showToast('error', 'Failed', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleAdd}
        className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <h3 className="font-display text-base font-bold text-[#102A56] dark:text-white">
          Add Department
        </h3>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Department Name"
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <input
            type="text"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Scope description"
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-2 dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
        <div className="mt-3 flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#102A56] px-4 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Department
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {departments.map((d) => (
          <div
            key={d.id}
            className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <h4 className="font-display text-sm font-bold text-[#102A56] dark:text-white">
              {d.department_name}
            </h4>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{d.description}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function AdminCategoriesView() {
  const { showToast } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [defaultDept, setDefaultDept] = useState('');

  const load = useCallback(async () => {
    const [cRes, dRes] = await Promise.all([
      apiRequest<{ categories: Category[] }>('/api/categories'),
      apiRequest<{ departments: Department[] }>('/api/departments'),
    ]);
    setCategories(cRes.categories);
    setDepartments(dRes.departments);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/categories', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          description: desc.trim(),
          defaultDepartmentId: defaultDept || null,
        }),
      });
      setName('');
      setDesc('');
      showToast('success', 'Category created');
      await load();
    } catch (err) {
      showToast('error', 'Failed', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleAdd}
        className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <h3 className="font-display text-base font-bold text-[#102A56] dark:text-white">
          Add Grievance Category
        </h3>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Category Name"
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <input
            type="text"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Category description"
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <select
            value={defaultDept}
            onChange={(e) => setDefaultDept(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="">Default department (optional)</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.department_name}
              </option>
            ))}
          </select>
        </div>
        <div className="mt-3 flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#102A56] px-4 py-2 text-xs font-semibold text-white"
          >
            <FolderTree className="h-3.5 w-3.5" />
            Add Category
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {categories.map((c) => (
          <div
            key={c.id}
            className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <h4 className="font-display text-sm font-bold text-[#102A56] dark:text-white">
              {c.name}
            </h4>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{c.description}</p>
            {c.department_name && (
              <p className="mt-2 text-[11px] font-semibold text-[#2563EB]">
                Default Queue: {c.department_name}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function AdminReportsView() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);

  useEffect(() => {
    Promise.all([
      apiRequest<AdminStats>('/api/admin/stats'),
      apiRequest<{ logs: AuditLogEntry[] }>('/api/admin/audit-logs'),
    ]).then(([s, l]) => {
      setStats(s);
      setLogs(l.logs);
    });
  }, []);

  if (!stats) return <TableSkeleton rows={5} />;

  const maxCat = Math.max(1, ...stats.byCategory.map((c) => c.count));
  const maxDept = Math.max(1, ...stats.byDepartment.map((d) => d.count));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-display text-base font-bold text-[#102A56] dark:text-white">
            Grievances by Category
          </h3>
          <div className="mt-4 space-y-3">
            {stats.byCategory.length === 0 ? (
              <p className="text-xs text-slate-500">No complaint data recorded yet.</p>
            ) : (
              stats.byCategory.map((item) => (
                <div key={item.name}>
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {item.name}
                    </span>
                    <span className="tabular-nums font-semibold text-[#102A56] dark:text-white">
                      {item.count}
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-[#2563EB]"
                      style={{ width: `${(item.count / maxCat) * 100}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-display text-base font-bold text-[#102A56] dark:text-white">
            Workload by Department
          </h3>
          <div className="mt-4 space-y-3">
            {stats.byDepartment.map((item) => (
              <div key={item.name}>
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {item.name}
                  </span>
                  <span className="tabular-nums font-semibold text-[#102A56] dark:text-white">
                    {item.count}
                  </span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-[#D6AD55]"
                    style={{ width: `${(item.count / maxDept) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <h3 className="font-display text-base font-bold text-[#102A56] dark:text-white">
            System Audit Trail
          </h3>
        </div>
        <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
          {logs.map((log) => (
            <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 px-6 py-3 text-xs">
              <div>
                <span className="font-mono font-semibold text-[#2563EB]">{log.action}</span>
                <span className="mx-2 text-slate-400">·</span>
                <span className="text-slate-700 dark:text-slate-300">
                  {log.actor_name || 'System'} ({log.entity_type})
                </span>
                {log.details && <span className="ml-2 text-slate-500">— {log.details}</span>}
              </div>
              <span className="tabular-nums text-[11px] text-slate-400">
                {formatDateTime(log.created_at)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AdminDashboard() {
  return (
    <DashboardLayout
      title="Administrator Command Console"
      subtitle="Manage grievances, staff assignments, departments, categories, and audit analytics"
      navItems={ADMIN_NAV}
    >
      <Routes>
        <Route index element={<AdminOverview />} />
        <Route path="complaints" element={<AdminComplaintsView />} />
        <Route path="assign" element={<AdminComplaintsView unassignedOnly />} />
        <Route path="staff" element={<AdminUsersView role="staff" />} />
        <Route path="students" element={<AdminUsersView role="student" />} />
        <Route path="departments" element={<AdminDepartmentsView />} />
        <Route path="categories" element={<AdminCategoriesView />} />
        <Route path="reports" element={<AdminReportsView />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="settings" element={<ProfilePage />} />
      </Routes>
    </DashboardLayout>
  );
}
