import express from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {
  createNotification,
  db,
  generateId,
  generateNextComplaintNumber,
  UPLOAD_DIR,
  writeAuditLog,
} from '../db.ts';
import {
  AuthRequest,
  extractTokenFromRequest,
  loadActiveUserById,
  requireAuth,
  requireRole,
  signAttachmentToken,
  verifySignedToken,
} from '../auth.ts';

const router = express.Router();

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'text/plain',
]);

const ALLOWED_PRIORITIES = new Set(['low', 'medium', 'high', 'urgent']);
const ALLOWED_CONFIDENTIALITY = new Set(['confidential', 'anonymous_to_staff', 'restricted']);
const VALID_STATUSES = [
  'Submitted',
  'Acknowledged',
  'Assigned',
  'Under Review',
  'In Progress',
  'Resolved',
  'Closed',
] as const;

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, '');
    const uniqueName = `${Date.now()}-${crypto.randomUUID()}${ext}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 5,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new Error('Only JPG, PNG, WebP, PDF, and TXT files up to 5MB are permitted.'));
      return;
    }
    cb(null, true);
  },
});

function cleanupUploadedFiles(files: Express.Multer.File[] | undefined) {
  if (!files) return;
  for (const file of files) {
    try {
      const resolved = path.resolve(UPLOAD_DIR, path.basename(file.filename));
      if (resolved.startsWith(UPLOAD_DIR + path.sep) && fs.existsSync(resolved)) {
        fs.unlinkSync(resolved);
      }
    } catch {
      // ignore cleanup error
    }
  }
}

router.get('/departments', (_req, res) => {
  const rows = db
    .prepare(`SELECT id, department_name, description, created_at FROM departments ORDER BY department_name ASC`)
    .all();
  res.json({ departments: rows });
});

router.get('/categories', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT c.id, c.name, c.description, c.default_department_id, c.is_active, d.department_name
       FROM categories c
       LEFT JOIN departments d ON c.default_department_id = d.id
       WHERE c.is_active = 1
       ORDER BY c.id ASC`
    )
    .all();
  res.json({ categories: rows });
});

router.post(
  '/complaints',
  requireAuth,
  requireRole('student'),
  (req, res, next) => {
    upload.array('attachments', 5)(req, res, (err) => {
      if (err) {
        return res.status(400).json({ error: err.message || 'Invalid file upload.' });
      }
      next();
    });
  },
  (req: AuthRequest, res) => {
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    try {
      const user = req.user!;
      const { title, category, departmentId, description, priority, confidentiality } = req.body ?? {};

      const cleanTitle = typeof title === 'string' ? title.trim() : '';
      const cleanCategory = typeof category === 'string' ? category.trim() : '';
      const cleanDeptId = typeof departmentId === 'string' ? departmentId.trim() : '';
      const cleanDesc = typeof description === 'string' ? description.trim() : '';
      const cleanPriority = typeof priority === 'string' ? priority.trim().toLowerCase() : 'medium';
      const cleanConf =
        typeof confidentiality === 'string' ? confidentiality.trim().toLowerCase() : 'confidential';

      if (cleanTitle.length < 5 || cleanTitle.length > 160) {
        cleanupUploadedFiles(files);
        return res.status(400).json({ error: 'Complaint title must be between 5 and 160 characters.' });
      }
      if (!cleanCategory) {
        cleanupUploadedFiles(files);
        return res.status(400).json({ error: 'Please select a complaint category.' });
      }
      if (cleanDesc.length < 20 || cleanDesc.length > 5000) {
        cleanupUploadedFiles(files);
        return res.status(400).json({ error: 'Detailed description must be between 20 and 5000 characters.' });
      }
      if (!ALLOWED_PRIORITIES.has(cleanPriority)) {
        cleanupUploadedFiles(files);
        return res.status(400).json({ error: 'Invalid priority selected.' });
      }
      if (!ALLOWED_CONFIDENTIALITY.has(cleanConf)) {
        cleanupUploadedFiles(files);
        return res.status(400).json({ error: 'Invalid confidentiality option selected.' });
      }

      const catRow = db
        .prepare(`SELECT id, name FROM categories WHERE name = ? AND is_active = 1`)
        .get(cleanCategory) as { id: string; name: string } | undefined;
      if (!catRow) {
        cleanupUploadedFiles(files);
        return res.status(400).json({ error: 'Selected category is invalid or inactive.' });
      }

      const deptRow = db
        .prepare(`SELECT id, department_name FROM departments WHERE id = ?`)
        .get(cleanDeptId) as { id: string; department_name: string } | undefined;
      if (!deptRow) {
        cleanupUploadedFiles(files);
        return res.status(400).json({ error: 'Selected department does not exist.' });
      }

      const complaintId = generateId();
      let complaintNumber = '';
      const nowIso = new Date().toISOString();

      db.exec('BEGIN IMMEDIATE');
      try {
        complaintNumber = generateNextComplaintNumber();

        db.prepare(
          `INSERT INTO complaints
           (id, complaint_number, student_id, title, category, department_id, description, priority, confidentiality, current_status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Acknowledged', ?, ?)`
        ).run(
          complaintId,
          complaintNumber,
          user.id,
          cleanTitle,
          catRow.name,
          deptRow.id,
          cleanDesc,
          cleanPriority,
          cleanConf,
          nowIso,
          nowIso
        );

        db.prepare(
          `INSERT INTO complaint_status_history (id, complaint_id, previous_status, new_status, remarks, updated_by, created_at)
           VALUES (?, ?, NULL, 'Submitted', ?, ?, ?)`
        ).run(
          generateId(),
          complaintId,
          'Grievance submitted securely through the student portal.',
          user.id,
          nowIso
        );

        const ackTime = new Date(Date.now() + 50).toISOString();
        db.prepare(
          `INSERT INTO complaint_status_history (id, complaint_id, previous_status, new_status, remarks, updated_by, created_at)
           VALUES (?, ?, 'Submitted', 'Acknowledged', ?, ?, ?)`
        ).run(
          generateId(),
          complaintId,
          `Automatically acknowledged with reference ${complaintNumber} and routed to ${deptRow.department_name} queue.`,
          user.id,
          ackTime
        );

        const insertAttachment = db.prepare(
          `INSERT INTO attachments (id, complaint_id, file_name, file_path, file_type, file_size, uploaded_by)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        );
        for (const f of files) {
          insertAttachment.run(
            generateId(),
            complaintId,
            f.originalname.slice(0, 180),
            path.basename(f.filename),
            f.mimetype,
            f.size,
            user.id
          );
        }

        createNotification(
          user.id,
          `Grievance Acknowledged (${complaintNumber})`,
          `Your grievance "${cleanTitle}" has been received and assigned reference ${complaintNumber}.`,
          complaintId
        );

        const admins = db
          .prepare(`SELECT id FROM profiles WHERE role = 'admin' AND account_status = 'active'`)
          .all() as Array<{ id: string }>;
        for (const admin of admins) {
          createNotification(
            admin.id,
            `New Grievance ${complaintNumber}`,
            `${cleanCategory} · Priority: ${cleanPriority.toUpperCase()} · ${deptRow.department_name}`,
            complaintId
          );
        }

        writeAuditLog(user.id, 'COMPLAINT_SUBMITTED', 'complaint', complaintId, complaintNumber);
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        cleanupUploadedFiles(files);
        throw err;
      }

      return res.status(201).json({
        acknowledgement: {
          id: complaintId,
          complaint_number: complaintNumber,
          student_reference: user.student_id || user.email,
          title: cleanTitle,
          category: catRow.name,
          department_name: deptRow.department_name,
          priority: cleanPriority,
          confidentiality: cleanConf,
          current_status: 'Acknowledged',
          created_at: nowIso,
        },
      });
    } catch (err) {
      console.error('Submit complaint failed:', err);
      return res.status(500).json({ error: 'Unable to submit grievance at this time.' });
    }
  }
);

router.get('/complaints', requireAuth, (req: AuthRequest, res) => {
  try {
    const user = req.user!;
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const priority = typeof req.query.priority === 'string' ? req.query.priority.trim() : '';
    const departmentId = typeof req.query.departmentId === 'string' ? req.query.departmentId.trim() : '';
    const sortBy = req.query.sortBy === 'priority' ? 'priority' : req.query.sortBy === 'updated_at' ? 'updated_at' : 'created_at';
    const sortDir = req.query.sortDir === 'asc' ? 'ASC' : 'DESC';
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (user.role === 'student') {
      conditions.push('c.student_id = ?');
      params.push(user.id);
    } else if (user.role === 'staff') {
      conditions.push('c.assigned_staff_id = ?');
      params.push(user.id);
    }

    if (status) {
      conditions.push('c.current_status = ?');
      params.push(status);
    }
    if (category) {
      conditions.push('c.category = ?');
      params.push(category);
    }
    if (priority) {
      conditions.push('c.priority = ?');
      params.push(priority);
    }
    if (departmentId) {
      conditions.push('c.department_id = ?');
      params.push(departmentId);
    }
    if (search) {
      conditions.push('(c.complaint_number LIKE ? OR c.title LIKE ? OR c.category LIKE ?)');
      const term = `%${search}%`;
      params.push(term, term, term);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const orderCol =
      sortBy === 'priority'
        ? `CASE c.priority WHEN 'urgent' THEN 4 WHEN 'high' THEN 3 WHEN 'medium' THEN 2 ELSE 1 END`
        : sortBy === 'updated_at'
          ? 'c.updated_at'
          : 'c.created_at';

    const countRow = db
      .prepare(`SELECT COUNT(*) as total FROM complaints c ${whereClause}`)
      .get(...params) as { total: number };

    const rows = db
      .prepare(
        `SELECT c.id, c.complaint_number, c.student_id, c.title, c.category, c.department_id,
                d.department_name, c.description, c.priority, c.confidentiality, c.current_status,
                c.assigned_staff_id, c.resolution_summary, c.created_at, c.updated_at, c.resolved_at,
                st.full_name AS student_name, st.student_id AS student_roll_number, st.email AS student_email,
                sf.full_name AS assigned_staff_name, sf.email AS assigned_staff_email,
                (SELECT h.remarks FROM complaint_status_history h WHERE h.complaint_id = c.id ORDER BY h.created_at DESC LIMIT 1) AS latest_remarks
         FROM complaints c
         JOIN departments d ON c.department_id = d.id
         JOIN profiles st ON c.student_id = st.id
         LEFT JOIN profiles sf ON c.assigned_staff_id = sf.id
         ${whereClause}
         ORDER BY ${orderCol} ${sortDir}
         LIMIT ? OFFSET ?`
      )
      .all(...params, limit, offset) as Array<Record<string, unknown>>;

    const sanitized = rows.map((row) => {
      if (user.role === 'staff' && row.confidentiality === 'anonymous_to_staff') {
        return {
          ...row,
          student_name: 'Protected Identity',
          student_roll_number: 'CONFIDENTIAL',
          student_email: null,
        };
      }
      return row;
    });

    res.json({
      complaints: sanitized,
      pagination: {
        total: countRow.total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(countRow.total / limit)),
      },
    });
  } catch (err) {
    console.error('List complaints failed:', err);
    res.status(500).json({ error: 'Failed to load complaints.' });
  }
});

function loadComplaintDetailForUser(whereSql: string, paramVal: string, userId: string, role: string) {
  const complaint = db
    .prepare(
      `SELECT c.id, c.complaint_number, c.student_id, c.title, c.category, c.department_id,
              d.department_name, c.description, c.priority, c.confidentiality, c.current_status,
              c.assigned_staff_id, c.resolution_summary, c.created_at, c.updated_at, c.resolved_at,
              st.full_name AS student_name, st.student_id AS student_roll_number, st.email AS student_email,
              sf.full_name AS assigned_staff_name, sf.email AS assigned_staff_email
       FROM complaints c
       JOIN departments d ON c.department_id = d.id
       JOIN profiles st ON c.student_id = st.id
       LEFT JOIN profiles sf ON c.assigned_staff_id = sf.id
       WHERE ${whereSql}`
    )
    .get(paramVal) as Record<string, unknown> | undefined;

  if (!complaint) return { status: 404 as const };

  if (role === 'student' && complaint.student_id !== userId) {
    return { status: 403 as const };
  }
  if (role === 'staff' && complaint.assigned_staff_id !== userId) {
    return { status: 403 as const };
  }

  const history = db
    .prepare(
      `SELECT h.id, h.complaint_id, h.previous_status, h.new_status, h.remarks, h.created_at,
              p.full_name AS updated_by_name, p.role AS updated_by_role
       FROM complaint_status_history h
       JOIN profiles p ON h.updated_by = p.id
       WHERE h.complaint_id = ?
       ORDER BY h.created_at ASC`
    )
    .all(complaint.id as string) as Array<Record<string, unknown>>;

  const sanitizedHistory = history.map((entry) => {
    if (role === 'staff' && complaint.confidentiality === 'anonymous_to_staff' && entry.updated_by_role === 'student') {
      return { ...entry, updated_by_name: 'Protected Student' };
    }
    return entry;
  });

  const assignments = db
    .prepare(
      `SELECT a.id, a.assigned_at, a.assignment_notes,
              sf.full_name AS staff_name, sf.email AS staff_email,
              adm.full_name AS assigned_by_name
       FROM assignments a
       JOIN profiles sf ON a.staff_id = sf.id
       JOIN profiles adm ON a.assigned_by = adm.id
       WHERE a.complaint_id = ?
       ORDER BY a.assigned_at DESC`
    )
    .all(complaint.id as string);

  const rawAttachments = db
    .prepare(
      `SELECT id, file_name, file_type, file_size, created_at
       FROM attachments WHERE complaint_id = ? ORDER BY created_at ASC`
    )
    .all(complaint.id as string) as Array<{
    id: string;
    file_name: string;
    file_type: string;
    file_size: number;
    created_at: string;
  }>;

  const attachments = rawAttachments.map((att) => ({
    ...att,
    url: `/api/attachments/${att.id}?token=${encodeURIComponent(signAttachmentToken(att.id, userId, 300))}`,
  }));

  const safeComplaint =
    role === 'staff' && complaint.confidentiality === 'anonymous_to_staff'
      ? {
          ...complaint,
          student_name: 'Protected Identity',
          student_roll_number: 'CONFIDENTIAL',
          student_email: null,
        }
      : complaint;

  return {
    status: 200 as const,
    data: {
      complaint: safeComplaint,
      history: sanitizedHistory,
      assignments,
      attachments,
    },
  };
}

router.get('/complaints/track/:complaintNumber', requireAuth, (req: AuthRequest, res) => {
  const num = String(req.params.complaintNumber || '').trim().toUpperCase();
  if (!num) {
    return res.status(400).json({ error: 'Complaint reference number is required.' });
  }
  const result = loadComplaintDetailForUser('c.complaint_number = ?', num, req.user!.id, req.user!.role);
  if (result.status === 404) {
    return res.status(404).json({ error: `No grievance found with reference ${num}.` });
  }
  if (result.status === 403) {
    return res.status(403).json({ error: 'You are not authorized to view this grievance.' });
  }
  return res.json(result.data);
});

router.get('/complaints/:id', requireAuth, (req: AuthRequest, res) => {
  const id = String(req.params.id || '').trim();
  const result = loadComplaintDetailForUser('c.id = ?', id, req.user!.id, req.user!.role);
  if (result.status === 404) {
    return res.status(404).json({ error: 'Grievance not found.' });
  }
  if (result.status === 403) {
    return res.status(403).json({ error: 'You are not authorized to view this grievance.' });
  }
  return res.json(result.data);
});

router.post('/complaints/:id/assign', requireAuth, requireRole('admin'), (req: AuthRequest, res) => {
  try {
    const complaintId = String(req.params.id || '').trim();
    const { staffId, departmentId, notes } = req.body ?? {};
    const cleanStaffId = typeof staffId === 'string' ? staffId.trim() : '';
    const cleanDeptId = typeof departmentId === 'string' ? departmentId.trim() : '';
    const cleanNotes = typeof notes === 'string' ? notes.trim().slice(0, 1000) : '';

    if (!cleanStaffId) {
      return res.status(400).json({ error: 'Please select a staff member to assign.' });
    }

    const complaint = db
      .prepare(`SELECT id, complaint_number, student_id, title, current_status, department_id FROM complaints WHERE id = ?`)
      .get(complaintId) as
      | {
          id: string;
          complaint_number: string;
          student_id: string;
          title: string;
          current_status: string;
          department_id: string;
        }
      | undefined;

    if (!complaint) {
      return res.status(404).json({ error: 'Grievance not found.' });
    }

    const staff = db
      .prepare(`SELECT id, full_name, role, account_status, department_id FROM profiles WHERE id = ?`)
      .get(cleanStaffId) as
      | { id: string; full_name: string; role: string; account_status: string; department_id: string | null }
      | undefined;

    if (!staff || staff.role !== 'staff' || staff.account_status !== 'active') {
      return res.status(400).json({ error: 'Selected assignee must be an active staff member.' });
    }

    const targetDeptId = cleanDeptId || staff.department_id || complaint.department_id;
    const deptExists = db
      .prepare(`SELECT id, department_name FROM departments WHERE id = ?`)
      .get(targetDeptId) as { id: string; department_name: string } | undefined;
    if (!deptExists) {
      return res.status(400).json({ error: 'Selected department does not exist.' });
    }

    const nextStatus =
      complaint.current_status === 'Submitted' || complaint.current_status === 'Acknowledged'
        ? 'Assigned'
        : complaint.current_status;
    const nowIso = new Date().toISOString();

    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(
        `UPDATE complaints
         SET assigned_staff_id = ?, department_id = ?, current_status = ?, updated_at = ?
         WHERE id = ?`
      ).run(staff.id, deptExists.id, nextStatus, nowIso, complaint.id);

      db.prepare(
        `INSERT INTO assignments (id, complaint_id, staff_id, assigned_by, assigned_at, assignment_notes)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(generateId(), complaint.id, staff.id, req.user!.id, nowIso, cleanNotes);

      db.prepare(
        `INSERT INTO complaint_status_history (id, complaint_id, previous_status, new_status, remarks, updated_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(
        generateId(),
        complaint.id,
        complaint.current_status,
        nextStatus,
        cleanNotes
          ? `Assigned to ${staff.full_name} (${deptExists.department_name}). Note: ${cleanNotes}`
          : `Assigned to ${staff.full_name} (${deptExists.department_name}).`,
        req.user!.id,
        nowIso
      );

      createNotification(
        staff.id,
        `New Assignment: ${complaint.complaint_number}`,
        `You have been assigned grievance "${complaint.title}" (${deptExists.department_name}).`,
        complaint.id
      );

      createNotification(
        complaint.student_id,
        `Staff Assigned (${complaint.complaint_number})`,
        `Your grievance has been assigned to ${deptExists.department_name} for review.`,
        complaint.id
      );

      writeAuditLog(
        req.user!.id,
        'COMPLAINT_ASSIGNED',
        'complaint',
        complaint.id,
        `Assigned ${complaint.complaint_number} to ${staff.full_name}`
      );
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    res.json({ message: `Grievance assigned to ${staff.full_name}.` });
  } catch (err) {
    console.error('Assign complaint failed:', err);
    res.status(500).json({ error: 'Failed to assign staff member.' });
  }
});

router.patch('/complaints/:id/status', requireAuth, requireRole('staff', 'admin'), (req: AuthRequest, res) => {
  try {
    const complaintId = String(req.params.id || '').trim();
    const { newStatus, remarks, resolutionSummary, requestInfo } = req.body ?? {};
    const cleanStatus = typeof newStatus === 'string' ? newStatus.trim() : '';
    const cleanRemarks = typeof remarks === 'string' ? remarks.trim().slice(0, 2000) : '';
    const cleanResolution =
      typeof resolutionSummary === 'string' ? resolutionSummary.trim().slice(0, 3000) : '';

    if (!VALID_STATUSES.includes(cleanStatus as (typeof VALID_STATUSES)[number])) {
      return res.status(400).json({ error: 'Invalid complaint status.' });
    }
    if (!cleanRemarks) {
      return res.status(400).json({ error: 'Please include remarks explaining this status update.' });
    }

    const complaint = db
      .prepare(
        `SELECT id, complaint_number, student_id, title, current_status, assigned_staff_id
         FROM complaints WHERE id = ?`
      )
      .get(complaintId) as
      | {
          id: string;
          complaint_number: string;
          student_id: string;
          title: string;
          current_status: string;
          assigned_staff_id: string | null;
        }
      | undefined;

    if (!complaint) {
      return res.status(404).json({ error: 'Grievance not found.' });
    }

    if (req.user!.role === 'staff' && complaint.assigned_staff_id !== req.user!.id) {
      return res.status(403).json({ error: 'You can only update grievances assigned to you.' });
    }

    if (cleanStatus === 'Resolved' && !cleanResolution && !cleanRemarks) {
      return res.status(400).json({ error: 'Resolution details are required to mark a grievance resolved.' });
    }

    const nowIso = new Date().toISOString();
    const resolvedAt = cleanStatus === 'Resolved' || cleanStatus === 'Closed' ? nowIso : null;

    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(
        `UPDATE complaints
         SET current_status = ?,
             resolution_summary = COALESCE(?, resolution_summary),
             resolved_at = COALESCE(?, resolved_at),
             updated_at = ?
         WHERE id = ?`
      ).run(
        cleanStatus,
        cleanResolution || (cleanStatus === 'Resolved' ? cleanRemarks : null),
        resolvedAt,
        nowIso,
        complaint.id
      );

      db.prepare(
        `INSERT INTO complaint_status_history (id, complaint_id, previous_status, new_status, remarks, updated_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(
        generateId(),
        complaint.id,
        complaint.current_status,
        cleanStatus,
        requestInfo ? `[Additional Information Requested] ${cleanRemarks}` : cleanRemarks,
        req.user!.id,
        nowIso
      );

      const notifTitle = requestInfo
        ? `Information Requested (${complaint.complaint_number})`
        : cleanStatus === 'Resolved'
          ? `Grievance Resolved (${complaint.complaint_number})`
          : `Status Updated: ${cleanStatus} (${complaint.complaint_number})`;

      createNotification(complaint.student_id, notifTitle, cleanRemarks, complaint.id);

      writeAuditLog(
        req.user!.id,
        'COMPLAINT_STATUS_UPDATED',
        'complaint',
        complaint.id,
        `${complaint.complaint_number}: ${complaint.current_status} -> ${cleanStatus}`
      );
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    res.json({ message: `Status updated to ${cleanStatus}.` });
  } catch (err) {
    console.error('Update status failed:', err);
    res.status(500).json({ error: 'Failed to update complaint status.' });
  }
});

router.post('/complaints/:id/student-reply', requireAuth, requireRole('student'), (req: AuthRequest, res) => {
  try {
    const complaintId = String(req.params.id || '').trim();
    const cleanRemarks = typeof req.body?.remarks === 'string' ? req.body.remarks.trim().slice(0, 2000) : '';
    if (cleanRemarks.length < 3) {
      return res.status(400).json({ error: 'Please enter a response before submitting.' });
    }

    const complaint = db
      .prepare(
        `SELECT id, complaint_number, student_id, current_status, assigned_staff_id
         FROM complaints WHERE id = ?`
      )
      .get(complaintId) as
      | {
          id: string;
          complaint_number: string;
          student_id: string;
          current_status: string;
          assigned_staff_id: string | null;
        }
      | undefined;

    if (!complaint) {
      return res.status(404).json({ error: 'Grievance not found.' });
    }
    if (complaint.student_id !== req.user!.id) {
      return res.status(403).json({ error: 'You can only reply to your own grievance.' });
    }

    const nowIso = new Date().toISOString();
    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(`UPDATE complaints SET updated_at = ? WHERE id = ?`).run(nowIso, complaint.id);
      db.prepare(
        `INSERT INTO complaint_status_history (id, complaint_id, previous_status, new_status, remarks, updated_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(
        generateId(),
        complaint.id,
        complaint.current_status,
        complaint.current_status,
        `[Student Follow-Up] ${cleanRemarks}`,
        req.user!.id,
        nowIso
      );

      if (complaint.assigned_staff_id) {
        createNotification(
          complaint.assigned_staff_id,
          `Student Follow-Up (${complaint.complaint_number})`,
          cleanRemarks,
          complaint.id
        );
      }

      writeAuditLog(req.user!.id, 'STUDENT_FOLLOW_UP', 'complaint', complaint.id, complaint.complaint_number);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    res.json({ message: 'Follow-up added to your grievance timeline.' });
  } catch (err) {
    console.error('Student reply failed:', err);
    res.status(500).json({ error: 'Failed to submit follow-up.' });
  }
});

router.get('/attachments/:id', (req, res) => {
  try {
    const attachmentId = String(req.params.id || '').trim();
    const queryToken = typeof req.query.token === 'string' ? req.query.token : '';
    let userId = '';

    if (queryToken) {
      const payload = verifySignedToken(queryToken);
      if (!payload || payload.typ !== 'attachment' || payload.attId !== attachmentId) {
        return res.status(403).json({ error: 'Attachment link is invalid or expired.' });
      }
      userId = payload.sub;
    } else {
      const bearerOrCookie = extractTokenFromRequest(req);
      const payload = bearerOrCookie ? verifySignedToken(bearerOrCookie) : null;
      if (!payload || payload.typ !== 'session') {
        return res.status(401).json({ error: 'Authentication required to access attachments.' });
      }
      userId = payload.sub;
    }

    const user = loadActiveUserById(userId);
    if (!user || user.account_status === 'suspended') {
      return res.status(403).json({ error: 'Access denied.' });
    }

    const record = db
      .prepare(
        `SELECT a.id, a.file_name, a.file_path, a.file_type, c.student_id, c.assigned_staff_id
         FROM attachments a
         JOIN complaints c ON a.complaint_id = c.id
         WHERE a.id = ?`
      )
      .get(attachmentId) as
      | {
          id: string;
          file_name: string;
          file_path: string;
          file_type: string;
          student_id: string;
          assigned_staff_id: string | null;
        }
      | undefined;

    if (!record) {
      return res.status(404).json({ error: 'Attachment not found.' });
    }

    const authorized =
      user.role === 'admin' ||
      (user.role === 'student' && record.student_id === user.id) ||
      (user.role === 'staff' && record.assigned_staff_id === user.id);

    if (!authorized) {
      return res.status(403).json({ error: 'You are not authorized to view this attachment.' });
    }

    const resolvedPath = path.resolve(UPLOAD_DIR, path.basename(record.file_path));
    if (!resolvedPath.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolvedPath)) {
      return res.status(404).json({ error: 'Attachment file is missing from storage.' });
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', record.file_type);
    const safeName = record.file_name.replace(/[^\w.\- ]/g, '_');
    res.setHeader('Content-Disposition', `inline; filename="${safeName}"`);
    return res.sendFile(resolvedPath);
  } catch (err) {
    console.error('Attachment download failed:', err);
    return res.status(500).json({ error: 'Unable to retrieve attachment.' });
  }
});

export default router;
