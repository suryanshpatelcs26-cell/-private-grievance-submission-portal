export type UserRole = 'student' | 'admin' | 'staff';

export type ComplaintStatus =
  | 'Submitted'
  | 'Acknowledged'
  | 'Assigned'
  | 'Under Review'
  | 'In Progress'
  | 'Resolved'
  | 'Closed';

export type ComplaintPriority = 'low' | 'medium' | 'high' | 'urgent';

export type ConfidentialityMode = 'confidential' | 'anonymous_to_staff' | 'restricted';

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  student_id: string | null;
  role: UserRole;
  department_id: string | null;
  department_name?: string | null;
  account_status: 'active' | 'suspended' | 'pending';
  email_verified: number;
  created_at: string;
  active_assignments?: number;
  submitted_complaints?: number;
}

export interface Department {
  id: string;
  department_name: string;
  description: string;
  created_at?: string;
}

export interface Category {
  id: string;
  name: string;
  description: string;
  default_department_id: string | null;
  department_name?: string | null;
  is_active?: number;
}

export interface Complaint {
  id: string;
  complaint_number: string;
  student_id: string;
  title: string;
  category: string;
  department_id: string;
  department_name: string;
  description: string;
  priority: ComplaintPriority;
  confidentiality: ConfidentialityMode;
  current_status: ComplaintStatus;
  assigned_staff_id: string | null;
  assigned_staff_name: string | null;
  assigned_staff_email: string | null;
  student_name: string;
  student_roll_number: string | null;
  student_email: string | null;
  resolution_summary: string | null;
  latest_remarks?: string | null;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
}

export interface StatusHistoryEntry {
  id: string;
  complaint_id: string;
  previous_status: string | null;
  new_status: ComplaintStatus;
  remarks: string;
  created_at: string;
  updated_by_name: string;
  updated_by_role: UserRole;
}

export interface AssignmentRecord {
  id: string;
  assigned_at: string;
  assignment_notes: string;
  staff_name: string;
  staff_email: string;
  assigned_by_name: string;
}

export interface AttachmentRecord {
  id: string;
  file_name: string;
  file_type: string;
  file_size: number;
  created_at: string;
  url: string;
}

export interface ComplaintDetailResponse {
  complaint: Complaint;
  history: StatusHistoryEntry[];
  assignments: AssignmentRecord[];
  attachments: AttachmentRecord[];
}

export interface AcknowledgementReceipt {
  id: string;
  complaint_number: string;
  student_reference: string;
  title: string;
  category: string;
  department_name: string;
  priority: ComplaintPriority;
  confidentiality: ConfidentialityMode;
  current_status: ComplaintStatus;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  complaint_id: string | null;
  complaint_number: string | null;
  is_read: number;
  created_at: string;
}

export interface AdminStats {
  summary: {
    totalComplaints: number;
    newComplaints: number;
    pendingComplaints: number;
    inProgressComplaints: number;
    resolvedComplaints: number;
    totalStudents: number;
    totalStaff: number;
  };
  byCategory: Array<{ name: string; count: number }>;
  byDepartment: Array<{ name: string; count: number }>;
  byPriority: Array<{ name: string; count: number }>;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details: string;
  created_at: string;
  actor_name: string | null;
  actor_role: UserRole | null;
}
