import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOAD_DIR = path.resolve(DATA_DIR, 'uploads');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'grievance.db');
export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA foreign_keys = ON;
  PRAGMA journal_mode = WAL;
  PRAGMA busy_timeout = 5000;
`);

export function initializeDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS departments (
      id TEXT PRIMARY KEY,
      department_name TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      default_department_id TEXT REFERENCES departments(id) ON DELETE SET NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      student_id TEXT UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('student', 'admin', 'staff')) DEFAULT 'student',
      department_id TEXT REFERENCES departments(id) ON DELETE SET NULL,
      account_status TEXT NOT NULL CHECK (account_status IN ('active', 'suspended', 'pending')) DEFAULT 'active',
      email_verified INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS complaint_sequences (
      year INTEGER PRIMARY KEY,
      last_value INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS complaints (
      id TEXT PRIMARY KEY,
      complaint_number TEXT NOT NULL UNIQUE,
      student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      department_id TEXT NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
      description TEXT NOT NULL,
      priority TEXT NOT NULL CHECK (priority IN ('low', 'medium', 'high', 'urgent')) DEFAULT 'medium',
      confidentiality TEXT NOT NULL CHECK (confidentiality IN ('confidential', 'anonymous_to_staff', 'restricted')) DEFAULT 'confidential',
      current_status TEXT NOT NULL CHECK (current_status IN ('Submitted', 'Acknowledged', 'Assigned', 'Under Review', 'In Progress', 'Resolved', 'Closed')) DEFAULT 'Submitted',
      assigned_staff_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      resolution_summary TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      resolved_at TEXT
    );

    CREATE TABLE IF NOT EXISTS assignments (
      id TEXT PRIMARY KEY,
      complaint_id TEXT NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
      staff_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      assigned_by TEXT NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
      assigned_at TEXT NOT NULL DEFAULT (datetime('now')),
      assignment_notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS complaint_status_history (
      id TEXT PRIMARY KEY,
      complaint_id TEXT NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
      previous_status TEXT,
      new_status TEXT NOT NULL,
      remarks TEXT NOT NULL DEFAULT '',
      updated_by TEXT NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS attachments (
      id TEXT PRIMARY KEY,
      complaint_id TEXT NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
      file_name TEXT NOT NULL,
      file_path TEXT NOT NULL,
      file_type TEXT NOT NULL,
      file_size INTEGER NOT NULL DEFAULT 0,
      uploaded_by TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      recipient_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      complaint_id TEXT REFERENCES complaints(id) ON DELETE CASCADE,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS email_verifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_complaints_student ON complaints(student_id);
    CREATE INDEX IF NOT EXISTS idx_complaints_staff ON complaints(assigned_staff_id);
    CREATE INDEX IF NOT EXISTS idx_complaints_status ON complaints(current_status);
    CREATE INDEX IF NOT EXISTS idx_complaints_number ON complaints(complaint_number);
    CREATE INDEX IF NOT EXISTS idx_history_complaint ON complaint_status_history(complaint_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON notifications(recipient_id, is_read, created_at);
    CREATE INDEX IF NOT EXISTS idx_assignments_complaint ON assignments(complaint_id, assigned_at);
    CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
  `);

  const defaultDepartments = [
    {
      id: 'dept-academic',
      name: 'Academic Affairs',
      desc: 'Examinations, grading disputes, coursework, attendance, and curriculum matters.',
    },
    {
      id: 'dept-faculty',
      name: 'Faculty & Conduct Review',
      desc: 'Teaching conduct, classroom fairness, supervision, and academic ethics.',
    },
    {
      id: 'dept-hostel',
      name: 'Hostel & Residential Life',
      desc: 'Room allocation, residence safety, hostel utilities, and warden coordination.',
    },
    {
      id: 'dept-mess',
      name: 'Dining & Mess Services',
      desc: 'Food hygiene, meal quality, dining hall standards, and catering feedback.',
    },
    {
      id: 'dept-infra',
      name: 'Campus Infrastructure',
      desc: 'Classrooms, labs, Wi-Fi connectivity, sanitation, and facility maintenance.',
    },
    {
      id: 'dept-finance',
      name: 'Finance & Bursar Office',
      desc: 'Tuition billing, scholarships, fee refunds, and financial clearance.',
    },
    {
      id: 'dept-ethics',
      name: 'Student Protection & Ethics Committee',
      desc: 'Confidential harassment, misconduct, ragging, and safety investigations.',
    },
    {
      id: 'dept-admin',
      name: 'General Administration',
      desc: 'Certificates, ID cards, registrar services, and cross-departmental requests.',
    },
  ];

  const insertDept = db.prepare(
    `INSERT OR IGNORE INTO departments (id, department_name, description) VALUES (?, ?, ?)`
  );
  for (const d of defaultDepartments) {
    insertDept.run(d.id, d.name, d.desc);
  }

  const defaultCategories = [
    { id: 'cat-academic', name: 'Academic Issues', desc: 'Grading, exam scheduling, syllabus, and evaluation concerns.', dept: 'dept-academic' },
    { id: 'cat-faculty', name: 'Faculty Complaints', desc: 'Instructional conduct, mentorship, or unfair treatment.', dept: 'dept-faculty' },
    { id: 'cat-hostel', name: 'Hostel Issues', desc: 'Accommodation, security, curfew, or residential amenities.', dept: 'dept-hostel' },
    { id: 'cat-mess', name: 'Mess and Food Quality', desc: 'Food safety, hygiene, nutrition, and dining service.', dept: 'dept-mess' },
    { id: 'cat-infra', name: 'Infrastructure', desc: 'Campus buildings, labs, network, power, and water facilities.', dept: 'dept-infra' },
    { id: 'cat-fee', name: 'Fee-related Issues', desc: 'Fee receipts, excess charges, scholarships, and refunds.', dept: 'dept-finance' },
    { id: 'cat-harassment', name: 'Harassment and Misconduct', desc: 'Zero-tolerance confidential safety and misconduct reports.', dept: 'dept-ethics' },
    { id: 'cat-admin', name: 'Administrative Issues', desc: 'Transcripts, documentation, records, and office delays.', dept: 'dept-admin' },
    { id: 'cat-other', name: 'Other', desc: 'Any institutional concern not covered by the above categories.', dept: 'dept-admin' },
  ];

  const insertCat = db.prepare(
    `INSERT OR IGNORE INTO categories (id, name, description, default_department_id) VALUES (?, ?, ?, ?)`
  );
  for (const c of defaultCategories) {
    insertCat.run(c.id, c.name, c.desc, c.dept);
  }
}

export function generateId(): string {
  return crypto.randomUUID();
}

export function generateNextComplaintNumber(): string {
  const year = new Date().getFullYear();
  db.prepare(`INSERT OR IGNORE INTO complaint_sequences (year, last_value) VALUES (?, 0)`).run(year);
  db.prepare(`UPDATE complaint_sequences SET last_value = last_value + 1 WHERE year = ?`).run(year);
  const row = db.prepare(`SELECT last_value FROM complaint_sequences WHERE year = ?`).get(year) as { last_value: number };
  const seq = String(row.last_value).padStart(4, '0');
  return `GRV-${year}-${seq}`;
}

export function writeAuditLog(
  actorId: string | null,
  action: string,
  entityType: string,
  entityId: string,
  details = ''
) {
  db.prepare(
    `INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)`
  ).run(generateId(), actorId, action, entityType, entityId, details);
}

export function createNotification(
  recipientId: string,
  title: string,
  message: string,
  complaintId: string | null = null
) {
  db.prepare(
    `INSERT INTO notifications (id, recipient_id, title, message, complaint_id) VALUES (?, ?, ?, ?, ?)`
  ).run(generateId(), recipientId, title, message, complaintId);
}
