import express from 'express';
import { db, generateId, writeAuditLog } from '../db.ts';
import { AuthRequest, hashPassword, requireAuth, requireRole } from '../auth.ts';

const router = express.Router();

router.get('/notifications', requireAuth, (req: AuthRequest, res) => {
  try {
    const user = req.user!;
    const rows = db
      .prepare(
        `SELECT n.id, n.title, n.message, n.complaint_id, n.is_read, n.created_at, c.complaint_number
         FROM notifications n
         LEFT JOIN complaints c ON n.complaint_id = c.id
         WHERE n.recipient_id = ?
         ORDER BY n.created_at DESC
         LIMIT 50`
      )
      .all(user.id);

    const unreadRow = db
      .prepare(`SELECT COUNT(*) as cnt FROM notifications WHERE recipient_id = ? AND is_read = 0`)
      .get(user.id) as { cnt: number };

    res.json({ notifications: rows, unreadCount: unreadRow.cnt });
  } catch (err) {
    console.error('Notifications fetch failed:', err);
    res.status(500).json({ error: 'Failed to load notifications.' });
  }
});

router.patch('/notifications/:id/read', requireAuth, (req: AuthRequest, res) => {
  const id = String(req.params.id || '').trim();
  const info = db
    .prepare(`UPDATE notifications SET is_read = 1 WHERE id = ? AND recipient_id = ?`)
    .run(id, req.user!.id);
  if (info.changes === 0) {
    return res.status(404).json({ error: 'Notification not found.' });
  }
  res.json({ ok: true });
});

router.patch('/notifications/read-all', requireAuth, (req: AuthRequest, res) => {
  db.prepare(`UPDATE notifications SET is_read = 1 WHERE recipient_id = ? AND is_read = 0`).run(req.user!.id);
  res.json({ ok: true });
});

router.get('/admin/stats', requireAuth, requireRole('admin'), (_req, res) => {
  try {
    const counts = db
      .prepare(
        `SELECT
          COUNT(*) AS totalComplaints,
          SUM(CASE WHEN current_status IN ('Submitted', 'Acknowledged') THEN 1 ELSE 0 END) AS newComplaints,
          SUM(CASE WHEN current_status IN ('Submitted', 'Acknowledged', 'Assigned', 'Under Review') THEN 1 ELSE 0 END) AS pendingComplaints,
          SUM(CASE WHEN current_status = 'In Progress' THEN 1 ELSE 0 END) AS inProgressComplaints,
          SUM(CASE WHEN current_status IN ('Resolved', 'Closed') THEN 1 ELSE 0 END) AS resolvedComplaints
         FROM complaints`
      )
      .get() as Record<string, number>;

    const userCounts = db
      .prepare(
        `SELECT
          SUM(CASE WHEN role = 'student' THEN 1 ELSE 0 END) AS totalStudents,
          SUM(CASE WHEN role = 'staff' THEN 1 ELSE 0 END) AS totalStaff
         FROM profiles`
      )
      .get() as Record<string, number>;

    const byCategory = db
      .prepare(
        `SELECT category AS name, COUNT(*) AS count
         FROM complaints GROUP BY category ORDER BY count DESC`
      )
      .all();

    const byDepartment = db
      .prepare(
        `SELECT d.department_name AS name, COUNT(c.id) AS count
         FROM departments d
         LEFT JOIN complaints c ON c.department_id = d.id
         GROUP BY d.id ORDER BY count DESC`
      )
      .all();

    const byPriority = db
      .prepare(
        `SELECT priority AS name, COUNT(*) AS count
         FROM complaints GROUP BY priority`
      )
      .all();

    res.json({
      summary: {
        totalComplaints: counts.totalComplaints || 0,
        newComplaints: counts.newComplaints || 0,
        pendingComplaints: counts.pendingComplaints || 0,
        inProgressComplaints: counts.inProgressComplaints || 0,
        resolvedComplaints: counts.resolvedComplaints || 0,
        totalStudents: userCounts.totalStudents || 0,
        totalStaff: userCounts.totalStaff || 0,
      },
      byCategory,
      byDepartment,
      byPriority,
    });
  } catch (err) {
    console.error('Admin stats failed:', err);
    res.status(500).json({ error: 'Failed to load analytics.' });
  }
});

router.get('/admin/users', requireAuth, requireRole('admin'), (req, res) => {
  try {
    const roleFilter = typeof req.query.role === 'string' ? req.query.role.trim() : '';
    const params: string[] = [];
    const where = roleFilter ? 'WHERE p.role = ?' : '';
    if (roleFilter) params.push(roleFilter);

    const rows = db
      .prepare(
        `SELECT p.id, p.full_name, p.email, p.student_id, p.role, p.department_id,
                d.department_name, p.account_status, p.email_verified, p.created_at,
                (SELECT COUNT(*) FROM complaints c WHERE c.assigned_staff_id = p.id AND c.current_status NOT IN ('Resolved', 'Closed')) AS active_assignments,
                (SELECT COUNT(*) FROM complaints c WHERE c.student_id = p.id) AS submitted_complaints
         FROM profiles p
         LEFT JOIN departments d ON p.department_id = d.id
         ${where}
         ORDER BY p.created_at DESC`
      )
      .all(...params);

    res.json({ users: rows });
  } catch (err) {
    console.error('Admin users failed:', err);
    res.status(500).json({ error: 'Failed to load user directory.' });
  }
});

router.post('/admin/staff', requireAuth, requireRole('admin'), (req: AuthRequest, res) => {
  try {
    const { fullName, email, password, departmentId } = req.body ?? {};
    const cleanName = typeof fullName === 'string' ? fullName.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const rawPassword = typeof password === 'string' ? password : '';
    const cleanDept = typeof departmentId === 'string' ? departmentId.trim() : '';

    if (cleanName.length < 2 || cleanName.length > 100) {
      return res.status(400).json({ error: 'Staff full name must be 2–100 characters.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please provide a valid staff email address.' });
    }
    if (rawPassword.length < 8) {
      return res.status(400).json({ error: 'Temporary password must be at least 8 characters.' });
    }
    const dept = db.prepare(`SELECT id, department_name FROM departments WHERE id = ?`).get(cleanDept) as
      | { id: string; department_name: string }
      | undefined;
    if (!dept) {
      return res.status(400).json({ error: 'Please select a valid department.' });
    }

    const exists = db.prepare(`SELECT id FROM profiles WHERE email = ?`).get(cleanEmail);
    if (exists) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const staffId = generateId();
    db.prepare(
      `INSERT INTO profiles (id, full_name, email, student_id, password_hash, role, department_id, account_status, email_verified)
       VALUES (?, ?, ?, NULL, ?, 'staff', ?, 'active', 1)`
    ).run(staffId, cleanName, cleanEmail, hashPassword(rawPassword), dept.id);

    writeAuditLog(req.user!.id, 'STAFF_CREATED', 'profile', staffId, `${cleanName} (${dept.department_name})`);

    res.status(201).json({
      message: `Staff account created for ${cleanName}.`,
      staff: {
        id: staffId,
        full_name: cleanName,
        email: cleanEmail,
        role: 'staff',
        department_id: dept.id,
        department_name: dept.department_name,
        account_status: 'active',
      },
    });
  } catch (err) {
    console.error('Create staff failed:', err);
    res.status(500).json({ error: 'Failed to create staff account.' });
  }
});

router.patch('/admin/users/:id', requireAuth, requireRole('admin'), (req: AuthRequest, res) => {
  try {
    const targetId = String(req.params.id || '').trim();
    const { accountStatus, departmentId } = req.body ?? {};

    const target = db
      .prepare(`SELECT id, role FROM profiles WHERE id = ?`)
      .get(targetId) as { id: string; role: string } | undefined;
    if (!target) {
      return res.status(404).json({ error: 'User not found.' });
    }
    if (target.id === req.user!.id && accountStatus === 'suspended') {
      return res.status(400).json({ error: 'You cannot suspend your own administrator account.' });
    }

    if (accountStatus) {
      if (!['active', 'suspended'].includes(accountStatus)) {
        return res.status(400).json({ error: 'Invalid account status.' });
      }
      db.prepare(`UPDATE profiles SET account_status = ?, updated_at = datetime('now') WHERE id = ?`).run(
        accountStatus,
        targetId
      );
    }

    if (departmentId !== undefined) {
      const dept = db.prepare(`SELECT id FROM departments WHERE id = ?`).get(departmentId);
      if (!dept) {
        return res.status(400).json({ error: 'Invalid department.' });
      }
      db.prepare(`UPDATE profiles SET department_id = ?, updated_at = datetime('now') WHERE id = ?`).run(
        departmentId,
        targetId
      );
    }

    writeAuditLog(req.user!.id, 'USER_UPDATED', 'profile', targetId, JSON.stringify({ accountStatus, departmentId }));
    res.json({ message: 'User updated successfully.' });
  } catch (err) {
    console.error('Update user failed:', err);
    res.status(500).json({ error: 'Failed to update user.' });
  }
});

router.post('/admin/departments', requireAuth, requireRole('admin'), (req: AuthRequest, res) => {
  try {
    const name = typeof req.body?.departmentName === 'string' ? req.body.departmentName.trim() : '';
    const desc = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ error: 'Department name must be 2–80 characters.' });
    }
    const duplicate = db.prepare(`SELECT id FROM departments WHERE LOWER(department_name) = LOWER(?)`).get(name);
    if (duplicate) {
      return res.status(409).json({ error: 'A department with this name already exists.' });
    }
    const id = `dept-${generateId().slice(0, 8)}`;
    db.prepare(`INSERT INTO departments (id, department_name, description) VALUES (?, ?, ?)`).run(id, name, desc);
    writeAuditLog(req.user!.id, 'DEPARTMENT_CREATED', 'department', id, name);
    res.status(201).json({ department: { id, department_name: name, description: desc } });
  } catch (err) {
    console.error('Create department failed:', err);
    res.status(500).json({ error: 'Failed to create department.' });
  }
});

router.delete('/admin/departments/:id', requireAuth, requireRole('admin'), (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id || '').trim();
    const used = db.prepare(`SELECT COUNT(*) as cnt FROM complaints WHERE department_id = ?`).get(id) as {
      cnt: number;
    };
    if (used.cnt > 0) {
      return res.status(400).json({ error: 'Cannot delete a department that has linked grievances.' });
    }
    const info = db.prepare(`DELETE FROM departments WHERE id = ?`).run(id);
    if (info.changes === 0) {
      return res.status(404).json({ error: 'Department not found.' });
    }
    writeAuditLog(req.user!.id, 'DEPARTMENT_DELETED', 'department', id, '');
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete department failed:', err);
    res.status(500).json({ error: 'Failed to delete department.' });
  }
});

router.post('/admin/categories', requireAuth, requireRole('admin'), (req: AuthRequest, res) => {
  try {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const desc = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const defaultDeptId =
      typeof req.body?.defaultDepartmentId === 'string' && req.body.defaultDepartmentId
        ? req.body.defaultDepartmentId.trim()
        : null;
    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ error: 'Category name must be 2–80 characters.' });
    }
    const duplicate = db.prepare(`SELECT id FROM categories WHERE LOWER(name) = LOWER(?)`).get(name);
    if (duplicate) {
      return res.status(409).json({ error: 'Category already exists.' });
    }
    const id = `cat-${generateId().slice(0, 8)}`;
    db.prepare(
      `INSERT INTO categories (id, name, description, default_department_id) VALUES (?, ?, ?, ?)`
    ).run(id, name, desc, defaultDeptId);
    writeAuditLog(req.user!.id, 'CATEGORY_CREATED', 'category', id, name);
    res.status(201).json({ category: { id, name, description: desc, default_department_id: defaultDeptId } });
  } catch (err) {
    console.error('Create category failed:', err);
    res.status(500).json({ error: 'Failed to create category.' });
  }
});

router.get('/admin/audit-logs', requireAuth, requireRole('admin'), (_req, res) => {
  const logs = db
    .prepare(
      `SELECT l.id, l.action, l.entity_type, l.entity_id, l.details, l.created_at,
              p.full_name AS actor_name, p.role AS actor_role
       FROM audit_logs l
       LEFT JOIN profiles p ON l.actor_id = p.id
       ORDER BY l.created_at DESC
       LIMIT 100`
    )
    .all();
  res.json({ logs });
});

export default router;
