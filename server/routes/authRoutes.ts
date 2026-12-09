import express from 'express';
import crypto from 'node:crypto';
import { db, generateId, writeAuditLog } from '../db.ts';
import {
  AuthRequest,
  clearSessionCookie,
  hashPassword,
  hashToken,
  loadActiveUserById,
  requireAuth,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
} from '../auth.ts';

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isStrongPassword(pw: string): boolean {
  return pw.length >= 8 && /[A-Z]/.test(pw) && /[a-z]/.test(pw) && /[0-9]/.test(pw);
}

router.get('/setup-status', (_req, res) => {
  const row = db
    .prepare(`SELECT COUNT(*) as cnt FROM profiles WHERE role = 'admin'`)
    .get() as { cnt: number };
  res.json({
    needsAdminSetup: row.cnt === 0,
    adminCount: row.cnt,
  });
});

router.post('/bootstrap-admin', (req, res) => {
  try {
    const { fullName, email, password } = req.body ?? {};
    const cleanName = typeof fullName === 'string' ? fullName.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const rawPassword = typeof password === 'string' ? password : '';

    if (cleanName.length < 2 || cleanName.length > 100) {
      return res.status(400).json({ error: 'Full name must be between 2 and 100 characters.' });
    }
    if (!EMAIL_RE.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a valid institutional email address.' });
    }
    if (!isStrongPassword(rawPassword)) {
      return res.status(400).json({
        error: 'Password must be at least 8 characters and include uppercase, lowercase, and a number.',
      });
    }

    db.exec('BEGIN IMMEDIATE');
    try {
      const existingAdmin = db
        .prepare(`SELECT COUNT(*) as cnt FROM profiles WHERE role = 'admin'`)
        .get() as { cnt: number };
      if (existingAdmin.cnt > 0) {
        db.exec('ROLLBACK');
        return res.status(409).json({
          error: 'An administrator account already exists. Please sign in on the login page.',
        });
      }

      const duplicate = db.prepare(`SELECT id FROM profiles WHERE email = ?`).get(cleanEmail);
      if (duplicate) {
        db.exec('ROLLBACK');
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }

      const userId = generateId();
      const passwordHash = hashPassword(rawPassword);

      db.prepare(
        `INSERT INTO profiles (id, full_name, email, student_id, password_hash, role, department_id, account_status, email_verified)
         VALUES (?, ?, ?, NULL, ?, 'admin', 'dept-admin', 'active', 1)`
      ).run(userId, cleanName, cleanEmail, passwordHash);

      writeAuditLog(userId, 'ADMIN_BOOTSTRAPPED', 'profile', userId, `Initial admin initialized for ${cleanEmail}`);
      db.exec('COMMIT');

      const user = loadActiveUserById(userId)!;
      const token = signSessionToken(user.id, user.role, 86400);
      setSessionCookie(res, req, token, false);
      return res.status(201).json({ token, user });
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  } catch (err) {
    console.error('Bootstrap admin failed:', err);
    return res.status(500).json({ error: 'Failed to initialize administrator account.' });
  }
});

router.post('/register', (req, res) => {
  try {
    const { fullName, studentId, email, password, confirmPassword } = req.body ?? {};
    const cleanName = typeof fullName === 'string' ? fullName.trim() : '';
    const cleanStudentId = typeof studentId === 'string' ? studentId.trim().toUpperCase() : '';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const rawPassword = typeof password === 'string' ? password : '';

    if (cleanName.length < 2 || cleanName.length > 100) {
      return res.status(400).json({ error: 'Full name must be between 2 and 100 characters.' });
    }
    if (!/^[A-Z0-9\-_]{4,32}$/.test(cleanStudentId)) {
      return res.status(400).json({
        error: 'Student ID must be 4–32 characters using letters, numbers, or hyphens.',
      });
    }
    if (!EMAIL_RE.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a valid college email address.' });
    }
    if (!isStrongPassword(rawPassword)) {
      return res.status(400).json({
        error: 'Password must be at least 8 characters with uppercase, lowercase, and numeric characters.',
      });
    }
    if (confirmPassword !== undefined && rawPassword !== confirmPassword) {
      return res.status(400).json({ error: 'Password and confirmation do not match.' });
    }

    const existingEmail = db.prepare(`SELECT id FROM profiles WHERE email = ?`).get(cleanEmail);
    if (existingEmail) {
      return res.status(409).json({ error: 'An account with this college email is already registered.' });
    }
    const existingSid = db.prepare(`SELECT id FROM profiles WHERE student_id = ?`).get(cleanStudentId);
    if (existingSid) {
      return res.status(409).json({ error: 'This Student ID is already registered.' });
    }

    const userId = generateId();
    const passwordHash = hashPassword(rawPassword);
    const verificationCode = crypto.randomInt(100000, 999999).toString();
    const verificationHash = hashToken(`${cleanEmail}:${verificationCode}`);
    const expiresAt = new Date(Date.now() + 24 * 3600 * 1000).toISOString();

    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(
        `INSERT INTO profiles (id, full_name, email, student_id, password_hash, role, account_status, email_verified)
         VALUES (?, ?, ?, ?, ?, 'student', 'active', 0)`
      ).run(userId, cleanName, cleanEmail, cleanStudentId, passwordHash);

      db.prepare(
        `INSERT INTO email_verifications (id, user_id, token_hash, expires_at)
         VALUES (?, ?, ?, ?)`
      ).run(generateId(), userId, verificationHash, expiresAt);

      writeAuditLog(userId, 'STUDENT_REGISTERED', 'profile', userId, `Registered student ${cleanStudentId}`);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    return res.status(201).json({
      message: 'Registration successful. Please verify your email address to activate your account.',
      requiresVerification: true,
      email: cleanEmail,
      verificationPreviewCode: verificationCode,
    });
  } catch (err) {
    console.error('Register failed:', err);
    return res.status(500).json({ error: 'Registration failed due to a server error.' });
  }
});

router.post('/verify-email', (req, res) => {
  try {
    const { email, code } = req.body ?? {};
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanCode = typeof code === 'string' ? code.trim() : '';

    if (!EMAIL_RE.test(cleanEmail) || !/^\d{6}$/.test(cleanCode)) {
      return res.status(400).json({ error: 'Please provide a valid email and 6-digit verification code.' });
    }

    const profile = db
      .prepare(`SELECT id, email_verified FROM profiles WHERE email = ?`)
      .get(cleanEmail) as { id: string; email_verified: number } | undefined;

    if (!profile) {
      return res.status(404).json({ error: 'No account found for this email address.' });
    }
    if (profile.email_verified === 1) {
      return res.json({ message: 'Email is already verified. You can sign in now.' });
    }

    const tokenHash = hashToken(`${cleanEmail}:${cleanCode}`);
    const record = db
      .prepare(
        `SELECT id, expires_at, used FROM email_verifications
         WHERE user_id = ? AND token_hash = ?
         ORDER BY created_at DESC LIMIT 1`
      )
      .get(profile.id, tokenHash) as { id: string; expires_at: string; used: number } | undefined;

    if (!record || record.used === 1 || new Date(record.expires_at).getTime() < Date.now()) {
      return res.status(400).json({ error: 'Verification code is invalid or has expired.' });
    }

    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(`UPDATE email_verifications SET used = 1 WHERE id = ?`).run(record.id);
      db.prepare(`UPDATE profiles SET email_verified = 1, updated_at = datetime('now') WHERE id = ?`).run(profile.id);
      writeAuditLog(profile.id, 'EMAIL_VERIFIED', 'profile', profile.id, 'Student verified email');
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    const user = loadActiveUserById(profile.id)!;
    const token = signSessionToken(user.id, user.role, 86400);
    setSessionCookie(res, req, token, false);
    return res.json({
      message: 'Email verified successfully.',
      token,
      user,
    });
  } catch (err) {
    console.error('Verify email failed:', err);
    return res.status(500).json({ error: 'Unable to verify email.' });
  }
});

router.post('/resend-verification', (req, res) => {
  try {
    const cleanEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!EMAIL_RE.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }
    const profile = db
      .prepare(`SELECT id, email_verified FROM profiles WHERE email = ?`)
      .get(cleanEmail) as { id: string; email_verified: number } | undefined;

    if (!profile) {
      return res.status(404).json({ error: 'Account not found.' });
    }
    if (profile.email_verified === 1) {
      return res.status(400).json({ error: 'This email is already verified.' });
    }

    const code = crypto.randomInt(100000, 999999).toString();
    const tokenHash = hashToken(`${cleanEmail}:${code}`);
    const expiresAt = new Date(Date.now() + 24 * 3600 * 1000).toISOString();

    db.prepare(
      `INSERT INTO email_verifications (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)`
    ).run(generateId(), profile.id, tokenHash, expiresAt);

    return res.json({
      message: 'A new 6-digit verification code has been issued.',
      verificationPreviewCode: code,
    });
  } catch (err) {
    console.error('Resend verification failed:', err);
    return res.status(500).json({ error: 'Could not resend verification code.' });
  }
});

router.post('/login', (req, res) => {
  try {
    const { email, password, rememberMe } = req.body ?? {};
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const rawPassword = typeof password === 'string' ? password : '';

    if (!EMAIL_RE.test(cleanEmail) || !rawPassword) {
      return res.status(400).json({ error: 'Please provide both email and password.' });
    }

    const row = db
      .prepare(
        `SELECT id, password_hash, role, account_status, email_verified
         FROM profiles WHERE email = ?`
      )
      .get(cleanEmail) as
      | {
          id: string;
          password_hash: string;
          role: 'student' | 'admin' | 'staff';
          account_status: string;
          email_verified: number;
        }
      | undefined;

    if (!row || !verifyPassword(rawPassword, row.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (row.account_status === 'suspended') {
      return res.status(403).json({
        error: 'Your account has been suspended. Contact the Grievance Administration Office.',
      });
    }

    if (row.email_verified !== 1) {
      return res.status(403).json({
        error: 'Please verify your email address before signing in.',
        code: 'EMAIL_NOT_VERIFIED',
        email: cleanEmail,
      });
    }

    const user = loadActiveUserById(row.id)!;
    const ttl = rememberMe ? 7 * 86400 : 86400;
    const token = signSessionToken(user.id, user.role, ttl);
    setSessionCookie(res, req, token, Boolean(rememberMe));
    writeAuditLog(user.id, 'USER_LOGIN', 'profile', user.id, `Signed in (${user.role})`);

    return res.json({ token, user });
  } catch (err) {
    console.error('Login failed:', err);
    return res.status(500).json({ error: 'Sign in failed due to a server error.' });
  }
});

router.post('/logout', (req: AuthRequest, res) => {
  clearSessionCookie(res, req);
  res.json({ message: 'Signed out successfully.' });
});

router.get('/me', requireAuth, (req: AuthRequest, res) => {
  res.json({ user: req.user });
});

router.patch('/profile', requireAuth, (req: AuthRequest, res) => {
  try {
    const user = req.user!;
    const { fullName, currentPassword, newPassword } = req.body ?? {};
    const cleanName = typeof fullName === 'string' ? fullName.trim() : user.full_name;

    if (cleanName.length < 2 || cleanName.length > 100) {
      return res.status(400).json({ error: 'Full name must be between 2 and 100 characters.' });
    }

    if (newPassword) {
      if (typeof currentPassword !== 'string' || !currentPassword) {
        return res.status(400).json({ error: 'Current password is required to set a new password.' });
      }
      if (typeof newPassword !== 'string' || !isStrongPassword(newPassword)) {
        return res.status(400).json({
          error: 'New password must be at least 8 characters with uppercase, lowercase, and numeric characters.',
        });
      }
      const row = db
        .prepare(`SELECT password_hash FROM profiles WHERE id = ?`)
        .get(user.id) as { password_hash: string };
      if (!verifyPassword(currentPassword, row.password_hash)) {
        return res.status(401).json({ error: 'Current password is incorrect.' });
      }
      db.prepare(
        `UPDATE profiles SET full_name = ?, password_hash = ?, updated_at = datetime('now') WHERE id = ?`
      ).run(cleanName, hashPassword(newPassword), user.id);
    } else {
      db.prepare(`UPDATE profiles SET full_name = ?, updated_at = datetime('now') WHERE id = ?`).run(
        cleanName,
        user.id
      );
    }

    writeAuditLog(user.id, 'PROFILE_UPDATED', 'profile', user.id, 'Updated profile settings');
    const updated = loadActiveUserById(user.id)!;
    return res.json({ user: updated, message: 'Profile updated successfully.' });
  } catch (err) {
    console.error('Update profile failed:', err);
    return res.status(500).json({ error: 'Failed to update profile.' });
  }
});

router.post('/forgot-password', (req, res) => {
  try {
    const cleanEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!EMAIL_RE.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const user = db
      .prepare(`SELECT id FROM profiles WHERE email = ?`)
      .get(cleanEmail) as { id: string } | undefined;

    if (!user) {
      return res.json({
        message: 'If an account matches this email, a password reset code has been generated.',
      });
    }

    const resetCode = crypto.randomInt(100000, 999999).toString();
    const tokenHash = hashToken(`${cleanEmail}:${resetCode}`);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

    db.prepare(
      `INSERT INTO password_resets (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)`
    ).run(generateId(), user.id, tokenHash, expiresAt);

    return res.json({
      message: 'A 6-digit password reset code has been generated (valid for 15 minutes).',
      resetPreviewCode: resetCode,
    });
  } catch (err) {
    console.error('Forgot password failed:', err);
    return res.status(500).json({ error: 'Could not initiate password reset.' });
  }
});

router.post('/reset-password', (req, res) => {
  try {
    const { email, code, newPassword } = req.body ?? {};
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanCode = typeof code === 'string' ? code.trim() : '';
    const rawPassword = typeof newPassword === 'string' ? newPassword : '';

    if (!EMAIL_RE.test(cleanEmail) || !/^\d{6}$/.test(cleanCode)) {
      return res.status(400).json({ error: 'Please enter your email and the 6-digit reset code.' });
    }
    if (!isStrongPassword(rawPassword)) {
      return res.status(400).json({
        error: 'Password must be at least 8 characters with uppercase, lowercase, and numeric characters.',
      });
    }

    const user = db
      .prepare(`SELECT id FROM profiles WHERE email = ?`)
      .get(cleanEmail) as { id: string } | undefined;
    if (!user) {
      return res.status(400).json({ error: 'Invalid or expired reset code.' });
    }

    const tokenHash = hashToken(`${cleanEmail}:${cleanCode}`);
    const resetRow = db
      .prepare(
        `SELECT id, expires_at, used FROM password_resets
         WHERE user_id = ? AND token_hash = ?
         ORDER BY created_at DESC LIMIT 1`
      )
      .get(user.id, tokenHash) as { id: string; expires_at: string; used: number } | undefined;

    if (!resetRow || resetRow.used === 1 || new Date(resetRow.expires_at).getTime() < Date.now()) {
      return res.status(400).json({ error: 'Invalid or expired reset code.' });
    }

    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(`UPDATE password_resets SET used = 1 WHERE id = ?`).run(resetRow.id);
      db.prepare(
        `UPDATE profiles SET password_hash = ?, email_verified = 1, updated_at = datetime('now') WHERE id = ?`
      ).run(hashPassword(rawPassword), user.id);
      writeAuditLog(user.id, 'PASSWORD_RESET', 'profile', user.id, 'Password reset completed');
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    return res.json({ message: 'Your password has been reset. You can now sign in.' });
  } catch (err) {
    console.error('Reset password failed:', err);
    return res.status(500).json({ error: 'Failed to reset password.' });
  }
});

export default router;
