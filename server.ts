import crypto from 'node:crypto';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  createSessionToken,
  getConfiguredAdminCode,
  hashPassword,
  verifyEnvAdminCode,
  verifyPassword,
  verifySessionToken,
} from './server/auth.ts';
import { getDatabase, mutateDatabase } from './server/store.ts';
import type {
  AggregatedTrajectoryPoint,
  CohortSummary,
  DashboardPayload,
  PortalUser,
  StudentRecord,
  StudentStatus,
  SubjectMasteryPoint,
  UserRole,
} from './src/types/portal.ts';

dotenv.config();

interface AuthenticatedRequest extends Request {
  currentUser?: PortalUser;
}

const VALID_ROLES: UserRole[] = ['admin', 'manager', 'viewer'];
const VALID_STATUSES: StudentStatus[] = ['on_track', 'needs_review', 'at_risk'];

function projectPublicUser(user: {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}): PortalUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 140;
}

function clampScore(value: unknown): number | null {
  if (typeof value !== 'number' || Number.isNaN(value) || value < 0 || value > 100) {
    return null;
  }
  return Math.round(value * 10) / 10;
}

function computeStanding(averageScore: number, attendanceRate: number): StudentStatus {
  if (averageScore >= 78 && attendanceRate >= 85) {
    return 'on_track';
  }
  if (averageScore < 68 || attendanceRate < 78) {
    return 'at_risk';
  }
  return 'needs_review';
}

async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired session' });
    return;
  }

  try {
    const db = await getDatabase();
    const user = db.users.find((item) => item.id === payload.uid);
    if (!user) {
      res.status(401).json({ error: 'Account no longer exists' });
      return;
    }
    req.currentUser = projectPublicUser(user);
    next();
  } catch {
    res.status(500).json({ error: 'Unable to verify session' });
  }
}

function requireRole(allowed: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.currentUser) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!allowed.includes(req.currentUser.role)) {
      res.status(403).json({
        error: `Access denied. Required role: ${allowed.join(' or ')}`,
      });
      return;
    }
    next();
  };
}

function buildDashboardPayload(
  db: Awaited<ReturnType<typeof getDatabase>>,
  cohortFilter: string,
  timeframe: string,
  statusFilter: string
): DashboardPayload {
  const cohortSummaries: CohortSummary[] = db.cohorts.map((cohort) => {
    const members = db.students.filter((s) => s.cohortId === cohort.id);
    const count = members.length;
    const meanScore =
      count > 0
        ? Math.round((members.reduce((sum, s) => sum + s.averageScore, 0) / count) * 10) / 10
        : 0;
    const meanAttendance =
      count > 0
        ? Math.round((members.reduce((sum, s) => sum + s.attendanceRate, 0) / count) * 10) / 10
        : 0;
    const flaggedCount = members.filter((s) => s.status !== 'on_track').length;
    return {
      ...cohort,
      studentCount: count,
      meanScore,
      meanAttendance,
      flaggedCount,
    };
  });

  const cohortStudents =
    cohortFilter && cohortFilter !== 'all'
      ? db.students.filter((s) => s.cohortId === cohortFilter)
      : db.students;

  const filteredStudents =
    statusFilter && statusFilter !== 'all'
      ? cohortStudents.filter((s) => s.status === statusFilter)
      : cohortStudents;

  const totalStudents = filteredStudents.length;
  const meanScore =
    totalStudents > 0
      ? Math.round(
          (filteredStudents.reduce((acc, s) => acc + s.averageScore, 0) / totalStudents) * 10
        ) / 10
      : 0;
  const meanAttendance =
    totalStudents > 0
      ? Math.round(
          (filteredStudents.reduce((acc, s) => acc + s.attendanceRate, 0) / totalStudents) * 10
        ) / 10
      : 0;
  const flaggedCount = filteredStudents.filter((s) => s.status !== 'on_track').length;

  const selectedCohort =
    cohortFilter && cohortFilter !== 'all'
      ? db.cohorts.find((c) => c.id === cohortFilter)
      : undefined;

  const targetBenchmark = selectedCohort
    ? selectedCohort.targetScore
    : Math.round(
        (db.cohorts.reduce((sum, c) => sum + c.targetScore, 0) /
          Math.max(1, db.cohorts.length)) *
          10
      ) / 10;

  const minWeekIndex = timeframe === '4w' ? 5 : 1;
  const relevantTrajectory = db.weeklyTrajectory.filter(
    (point) =>
      point.weekIndex >= minWeekIndex &&
      (cohortFilter === 'all' || !cohortFilter || point.cohortId === cohortFilter)
  );

  const weekMap = new Map<
    number,
    { week: string; scores: number[]; attendances: number[] }
  >();
  for (const point of relevantTrajectory) {
    const existing = weekMap.get(point.weekIndex) ?? {
      week: point.week,
      scores: [],
      attendances: [],
    };
    existing.scores.push(point.avgScore);
    existing.attendances.push(point.attendanceRate);
    weekMap.set(point.weekIndex, existing);
  }

  const trajectory: AggregatedTrajectoryPoint[] = Array.from(weekMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([, bucket]) => ({
      week: bucket.week,
      avgScore:
        Math.round(
          (bucket.scores.reduce((sum, v) => sum + v, 0) / bucket.scores.length) * 10
        ) / 10,
      attendanceRate:
        Math.round(
          (bucket.attendances.reduce((sum, v) => sum + v, 0) / bucket.attendances.length) * 10
        ) / 10,
      targetScore: targetBenchmark,
    }));

  const subjectKeys: Array<{
    key: keyof StudentRecord['subjects'];
    label: string;
  }> = [
    { key: 'mathematics', label: 'Mathematics' },
    { key: 'algorithms', label: 'Algorithms' },
    { key: 'dataSystems', label: 'Data Systems' },
    { key: 'communication', label: 'Communication' },
  ];

  const subjectMastery: SubjectMasteryPoint[] = subjectKeys.map(({ key, label }) => {
    const average =
      totalStudents > 0
        ? Math.round(
            (filteredStudents.reduce((sum, s) => sum + s.subjects[key], 0) / totalStudents) * 10
          ) / 10
        : 0;
    return {
      subject: label,
      average,
      target: targetBenchmark,
    };
  });

  const standingLabels: Array<{ status: StudentStatus; label: string }> = [
    { status: 'on_track', label: 'On Track' },
    { status: 'needs_review', label: 'Needs Review' },
    { status: 'at_risk', label: 'At Risk' },
  ];

  const baseCount = Math.max(1, cohortStudents.length);
  const standingBreakdown = standingLabels.map(({ status, label }) => {
    const count = cohortStudents.filter((s) => s.status === status).length;
    return {
      status,
      label,
      count,
      percentage: Math.round((count / baseCount) * 100),
    };
  });

  return {
    kpis: {
      totalStudents,
      activeCohorts: selectedCohort ? 1 : db.cohorts.length,
      meanScore,
      targetBenchmark,
      meanAttendance,
      flaggedCount,
    },
    trajectory,
    subjectMastery,
    standingBreakdown,
    cohorts: cohortSummaries,
    students: filteredStudents,
  };
}

async function startServer(): Promise<void> {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '256kb' }));

  // Auth status (public metadata only; never leaks users or secrets)
  app.get('/api/auth/status', async (_req, res) => {
    try {
      const db = await getDatabase();
      const hasAdmin = db.users.some((u) => u.role === 'admin');
      const hasEnvAdminCode = Boolean(getConfiguredAdminCode());
      res.json({ hasAdmin, hasEnvAdminCode });
    } catch {
      res.status(500).json({ error: 'Unable to check portal status' });
    }
  });

  // First-run atomic Admin Claim (disabled once an admin exists or ADMIN_ACCESS_CODE is configured)
  app.post('/api/auth/claim-admin', async (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (name.length < 2 || name.length > 80) {
      res.status(400).json({ error: 'Full name must be 2–80 characters' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Valid email address is required' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be at least 8 characters' });
      return;
    }
    if (getConfiguredAdminCode()) {
      res.status(403).json({
        error: 'Portal uses configured AKADEMIA_ADMIN_PASSCODE for admin login',
      });
      return;
    }

    try {
      const created = await mutateDatabase((db) => {
        const alreadyHasAdmin = db.users.some((u) => u.role === 'admin');
        if (alreadyHasAdmin) {
          return { conflict: 'Admin account has already been claimed' as const };
        }
        if (db.users.some((u) => u.email === email)) {
          return { conflict: 'Email is already registered' as const };
        }
        const now = new Date().toISOString();
        const userRecord = {
          id: crypto.randomUUID(),
          name,
          email,
          role: 'admin' as UserRole,
          passwordHash: hashPassword(password),
          createdAt: now,
        };
        db.users.push(userRecord);
        db.activityLogs.unshift({
          id: crypto.randomUUID(),
          actorName: name,
          actorEmail: email,
          actorRole: 'admin',
          action: 'Claimed initial Portal Admin account',
          target: email,
          createdAt: now,
        });
        return { user: projectPublicUser(userRecord) };
      });

      if ('conflict' in created) {
        res.status(409).json({ error: created.conflict });
        return;
      }

      const token = createSessionToken(created.user.id, created.user.role);
      res.status(201).json({ token, user: created.user });
    } catch {
      res.status(500).json({ error: 'Failed to claim admin account' });
    }
  });

  // Optional ADMIN_ACCESS_CODE sign-in when configured in Secrets/.env
  app.post('/api/auth/admin-code', async (req, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code : '';
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : 'Portal Admin';
    const email =
      typeof req.body?.email === 'string' && isValidEmail(req.body.email.trim())
        ? req.body.email.trim().toLowerCase()
        : 'admin@akademia.edu';

    if (!getConfiguredAdminCode()) {
      res.status(400).json({ error: 'Admin access code is not configured' });
      return;
    }
    if (!verifyEnvAdminCode(code)) {
      res.status(401).json({ error: 'Invalid admin access code' });
      return;
    }

    try {
      const user = await mutateDatabase((db) => {
        let existing = db.users.find((u) => u.email === email);
        const now = new Date().toISOString();
        if (!existing) {
          existing = {
            id: crypto.randomUUID(),
            name: name || 'Portal Admin',
            email,
            role: 'admin',
            passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
            createdAt: now,
          };
          db.users.push(existing);
        } else if (existing.role !== 'admin') {
          existing.role = 'admin';
        }
        return projectPublicUser(existing);
      });
      const token = createSessionToken(user.id, user.role);
      res.json({ token, user });
    } catch {
      res.status(500).json({ error: 'Failed to verify admin code' });
    }
  });

  // Standard public registration (always creates Viewer role on server)
  app.post('/api/auth/register', async (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (name.length < 2 || name.length > 80) {
      res.status(400).json({ error: 'Full name must be 2–80 characters' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Valid email address is required' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be at least 8 characters' });
      return;
    }

    try {
      const created = await mutateDatabase((db) => {
        if (db.users.some((u) => u.email === email)) {
          return { conflict: 'Email is already registered' as const };
        }
        const now = new Date().toISOString();
        const userRecord = {
          id: crypto.randomUUID(),
          name,
          email,
          role: 'viewer' as UserRole,
          passwordHash: hashPassword(password),
          createdAt: now,
        };
        db.users.push(userRecord);
        db.activityLogs.unshift({
          id: crypto.randomUUID(),
          actorName: name,
          actorEmail: email,
          actorRole: 'viewer',
          action: 'Registered portal account (Viewer)',
          target: email,
          createdAt: now,
        });
        return { user: projectPublicUser(userRecord) };
      });

      if ('conflict' in created) {
        res.status(409).json({ error: created.conflict });
        return;
      }

      const token = createSessionToken(created.user.id, created.user.role);
      res.status(201).json({ token, user: created.user });
    } catch {
      res.status(500).json({ error: 'Failed to register account' });
    }
  });

  // Standard email + password sign-in
  app.post('/api/auth/login', async (req, res) => {
    const email =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Email and password are required' });
      return;
    }

    try {
      const db = await getDatabase();
      const user = db.users.find((u) => u.email === email);
      if (!user || !verifyPassword(password, user.passwordHash)) {
        res.status(401).json({ error: 'Invalid email or password' });
        return;
      }
      const token = createSessionToken(user.id, user.role);
      res.json({ token, user: projectPublicUser(user) });
    } catch {
      res.status(500).json({ error: 'Sign-in failed' });
    }
  });

  // Current authenticated user profile
  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.currentUser });
  });

  // Dashboard analytics & filtered student records (All authenticated roles)
  app.get(
    '/api/dashboard',
    requireAuth,
    requireRole(['admin', 'manager', 'viewer']),
    async (req, res) => {
      const cohortId =
        typeof req.query.cohortId === 'string' ? req.query.cohortId : 'all';
      const timeframe =
        typeof req.query.timeframe === 'string' ? req.query.timeframe : '8w';
      const status = typeof req.query.status === 'string' ? req.query.status : 'all';

      try {
        const db = await getDatabase();
        const payload = buildDashboardPayload(db, cohortId, timeframe, status);
        res.json(payload);
      } catch {
        res.status(500).json({ error: 'Failed to load analytics dashboard' });
      }
    }
  );

  // Create new academic cohort (Admin only)
  app.post('/api/cohorts', requireAuth, requireRole(['admin']), async (req: AuthenticatedRequest, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const term = typeof req.body?.term === 'string' ? req.body.term.trim() : '';
    const leadInstructor =
      typeof req.body?.leadInstructor === 'string' ? req.body.leadInstructor.trim() : '';
    const targetScore = clampScore(Number(req.body?.targetScore));

    if (code.length < 3 || code.length > 20 || !/^[A-Z0-9-]+$/.test(code)) {
      res.status(400).json({ error: 'Cohort code must be 3–20 alphanumeric characters' });
      return;
    }
    if (name.length < 3 || name.length > 100) {
      res.status(400).json({ error: 'Cohort name must be 3–100 characters' });
      return;
    }
    if (term.length < 3 || term.length > 60) {
      res.status(400).json({ error: 'Academic term is required' });
      return;
    }
    if (leadInstructor.length < 2 || leadInstructor.length > 80) {
      res.status(400).json({ error: 'Lead instructor name is required' });
      return;
    }
    if (targetScore === null) {
      res.status(400).json({ error: 'Target score must be between 0 and 100' });
      return;
    }

    try {
      const created = await mutateDatabase((db) => {
        if (db.cohorts.some((c) => c.code === code)) {
          return { conflict: 'Cohort code already exists' as const };
        }
        const cohortId = `cohort-${code.toLowerCase()}-${Date.now().toString(36)}`;
        const newCohort = {
          id: cohortId,
          code,
          name,
          term,
          targetScore,
          leadInstructor,
        };
        db.cohorts.push(newCohort);
        for (let weekIndex = 1; weekIndex <= 8; weekIndex += 1) {
          db.weeklyTrajectory.push({
            week: `Week ${weekIndex}`,
            weekIndex,
            cohortId,
            avgScore: targetScore,
            attendanceRate: 90,
          });
        }
        if (req.currentUser) {
          db.activityLogs.unshift({
            id: crypto.randomUUID(),
            actorName: req.currentUser.name,
            actorEmail: req.currentUser.email,
            actorRole: req.currentUser.role,
            action: `Created cohort ${code}`,
            target: name,
            createdAt: new Date().toISOString(),
          });
        }
        return { cohort: newCohort };
      });

      if ('conflict' in created) {
        res.status(409).json({ error: created.conflict });
        return;
      }

      res.status(201).json(created);
    } catch {
      res.status(500).json({ error: 'Failed to create cohort' });
    }
  });

  // Enroll new student (Admin & Manager)
  app.post(
    '/api/students',
    requireAuth,
    requireRole(['admin', 'manager']),
    async (req: AuthenticatedRequest, res) => {
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const email =
        typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const studentCode =
        typeof req.body?.studentCode === 'string'
          ? req.body.studentCode.trim().toUpperCase()
          : '';
      const cohortId = typeof req.body?.cohortId === 'string' ? req.body.cohortId : '';
      const attendanceRate = clampScore(Number(req.body?.attendanceRate));

      const mathematics = clampScore(Number(req.body?.subjects?.mathematics));
      const algorithms = clampScore(Number(req.body?.subjects?.algorithms));
      const dataSystems = clampScore(Number(req.body?.subjects?.dataSystems));
      const communication = clampScore(Number(req.body?.subjects?.communication));

      if (name.length < 2 || name.length > 90) {
        res.status(400).json({ error: 'Student name must be 2–90 characters' });
        return;
      }
      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'Valid student email is required' });
        return;
      }
      if (studentCode.length < 3 || studentCode.length > 20 || !/^[A-Z0-9-]+$/.test(studentCode)) {
        res.status(400).json({ error: 'Student code must be 3–20 alphanumeric characters' });
        return;
      }
      if (
        attendanceRate === null ||
        mathematics === null ||
        algorithms === null ||
        dataSystems === null ||
        communication === null
      ) {
        res.status(400).json({ error: 'Scores and attendance must be numbers between 0 and 100' });
        return;
      }

      const averageScore =
        Math.round(((mathematics + algorithms + dataSystems + communication) / 4) * 10) / 10;
      const requestedStatus = req.body?.status;
      const status: StudentStatus = VALID_STATUSES.includes(requestedStatus)
        ? requestedStatus
        : computeStanding(averageScore, attendanceRate);

      try {
        const result = await mutateDatabase((db) => {
          if (!db.cohorts.some((c) => c.id === cohortId)) {
            return { error: 'Selected cohort does not exist', code: 400 as const };
          }
          if (db.students.some((s) => s.studentCode === studentCode || s.email === email)) {
            return { error: 'Student code or email already exists', code: 409 as const };
          }
          const now = new Date().toISOString();
          const newStudent: StudentRecord = {
            id: `stu-${crypto.randomUUID().slice(0, 8)}`,
            studentCode,
            name,
            email,
            cohortId,
            averageScore,
            attendanceRate,
            status,
            subjects: { mathematics, algorithms, dataSystems, communication },
            updatedAt: now,
          };
          db.students.unshift(newStudent);
          if (req.currentUser) {
            db.activityLogs.unshift({
              id: crypto.randomUUID(),
              actorName: req.currentUser.name,
              actorEmail: req.currentUser.email,
              actorRole: req.currentUser.role,
              action: `Enrolled student ${studentCode}`,
              target: name,
              createdAt: now,
            });
          }
          return { student: newStudent };
        });

        if ('error' in result) {
          res.status(result.code ?? 400).json({ error: result.error });
          return;
        }
        res.status(201).json(result);
      } catch {
        res.status(500).json({ error: 'Failed to enroll student' });
      }
    }
  );

  // Update student record (Admin & Manager)
  app.patch(
    '/api/students/:id',
    requireAuth,
    requireRole(['admin', 'manager']),
    async (req: AuthenticatedRequest, res) => {
      const studentId = req.params.id;
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const cohortId = typeof req.body?.cohortId === 'string' ? req.body.cohortId : '';
      const attendanceRate = clampScore(Number(req.body?.attendanceRate));
      const mathematics = clampScore(Number(req.body?.subjects?.mathematics));
      const algorithms = clampScore(Number(req.body?.subjects?.algorithms));
      const dataSystems = clampScore(Number(req.body?.subjects?.dataSystems));
      const communication = clampScore(Number(req.body?.subjects?.communication));

      if (name.length < 2 || name.length > 90) {
        res.status(400).json({ error: 'Student name must be 2–90 characters' });
        return;
      }
      if (
        attendanceRate === null ||
        mathematics === null ||
        algorithms === null ||
        dataSystems === null ||
        communication === null
      ) {
        res.status(400).json({ error: 'Scores and attendance must be numbers between 0 and 100' });
        return;
      }

      const averageScore =
        Math.round(((mathematics + algorithms + dataSystems + communication) / 4) * 10) / 10;
      const requestedStatus = req.body?.status;
      const status: StudentStatus = VALID_STATUSES.includes(requestedStatus)
        ? requestedStatus
        : computeStanding(averageScore, attendanceRate);

      try {
        const result = await mutateDatabase((db) => {
          const student = db.students.find((s) => s.id === studentId);
          if (!student) {
            return { error: 'Student record not found', code: 404 as const };
          }
          if (!db.cohorts.some((c) => c.id === cohortId)) {
            return { error: 'Selected cohort does not exist', code: 400 as const };
          }
          const now = new Date().toISOString();
          student.name = name;
          student.cohortId = cohortId;
          student.attendanceRate = attendanceRate;
          student.subjects = { mathematics, algorithms, dataSystems, communication };
          student.averageScore = averageScore;
          student.status = status;
          student.updatedAt = now;

          if (req.currentUser) {
            db.activityLogs.unshift({
              id: crypto.randomUUID(),
              actorName: req.currentUser.name,
              actorEmail: req.currentUser.email,
              actorRole: req.currentUser.role,
              action: `Updated assessment & attendance for ${student.studentCode}`,
              target: `${student.name} (${averageScore}%)`,
              createdAt: now,
            });
          }
          return { student };
        });

        if ('error' in result) {
          res.status(result.code ?? 400).json({ error: result.error });
          return;
        }
        res.json(result);
      } catch {
        res.status(500).json({ error: 'Failed to update student record' });
      }
    }
  );

  // Delete student record (Admin only)
  app.delete(
    '/api/students/:id',
    requireAuth,
    requireRole(['admin']),
    async (req: AuthenticatedRequest, res) => {
      const studentId = req.params.id;
      try {
        const result = await mutateDatabase((db) => {
          const index = db.students.findIndex((s) => s.id === studentId);
          if (index === -1) {
            return { error: 'Student record not found', code: 404 as const };
          }
          const [removed] = db.students.splice(index, 1);
          if (req.currentUser) {
            db.activityLogs.unshift({
              id: crypto.randomUUID(),
              actorName: req.currentUser.name,
              actorEmail: req.currentUser.email,
              actorRole: req.currentUser.role,
              action: `Removed student ${removed.studentCode}`,
              target: removed.name,
              createdAt: new Date().toISOString(),
            });
          }
          return { deletedId: removed.id };
        });

        if ('error' in result) {
          res.status(result.code ?? 400).json({ error: result.error });
          return;
        }
        res.json(result);
      } catch {
        res.status(500).json({ error: 'Failed to delete student record' });
      }
    }
  );

  // List portal team users (Admin only)
  app.get('/api/users', requireAuth, requireRole(['admin']), async (_req, res) => {
    try {
      const db = await getDatabase();
      res.json({ users: db.users.map(projectPublicUser) });
    } catch {
      res.status(500).json({ error: 'Failed to load portal users' });
    }
  });

  // Provision portal user with explicit role (Admin only)
  app.post('/api/users', requireAuth, requireRole(['admin']), async (req: AuthenticatedRequest, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const role = req.body?.role as UserRole;

    if (name.length < 2 || name.length > 80) {
      res.status(400).json({ error: 'Full name must be 2–80 characters' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Valid email address is required' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be at least 8 characters' });
      return;
    }
    if (!VALID_ROLES.includes(role)) {
      res.status(400).json({ error: 'Invalid role selected' });
      return;
    }

    try {
      const result = await mutateDatabase((db) => {
        if (db.users.some((u) => u.email === email)) {
          return { conflict: 'Email is already registered' as const };
        }
        const now = new Date().toISOString();
        const userRecord = {
          id: crypto.randomUUID(),
          name,
          email,
          role,
          passwordHash: hashPassword(password),
          createdAt: now,
        };
        db.users.push(userRecord);
        if (req.currentUser) {
          db.activityLogs.unshift({
            id: crypto.randomUUID(),
            actorName: req.currentUser.name,
            actorEmail: req.currentUser.email,
            actorRole: req.currentUser.role,
            action: `Provisioned ${role} account`,
            target: `${name} (${email})`,
            createdAt: now,
          });
        }
        return { user: projectPublicUser(userRecord) };
      });

      if ('conflict' in result) {
        res.status(409).json({ error: result.conflict });
        return;
      }
      res.status(201).json(result);
    } catch {
      res.status(500).json({ error: 'Failed to create team account' });
    }
  });

  // Update user role (Admin only, with last-admin lockout protection)
  app.patch(
    '/api/users/:id/role',
    requireAuth,
    requireRole(['admin']),
    async (req: AuthenticatedRequest, res) => {
      const targetUserId = req.params.id;
      const nextRole = req.body?.role as UserRole;
      if (!VALID_ROLES.includes(nextRole)) {
        res.status(400).json({ error: 'Invalid role specified' });
        return;
      }

      try {
        const result = await mutateDatabase((db) => {
          const targetUser = db.users.find((u) => u.id === targetUserId);
          if (!targetUser) {
            return { error: 'User not found', code: 404 as const };
          }
          const adminCount = db.users.filter((u) => u.role === 'admin').length;
          if (targetUser.role === 'admin' && nextRole !== 'admin' && adminCount <= 1) {
            return {
              error: 'Cannot demote the last remaining Portal Admin',
              code: 400 as const,
            };
          }
          const previousRole = targetUser.role;
          targetUser.role = nextRole;
          if (req.currentUser) {
            db.activityLogs.unshift({
              id: crypto.randomUUID(),
              actorName: req.currentUser.name,
              actorEmail: req.currentUser.email,
              actorRole: req.currentUser.role,
              action: `Changed role (${previousRole} -> ${nextRole})`,
              target: `${targetUser.name} (${targetUser.email})`,
              createdAt: new Date().toISOString(),
            });
          }
          return { user: projectPublicUser(targetUser) };
        });

        if ('error' in result) {
          res.status(result.code ?? 400).json({ error: result.error });
          return;
        }
        res.json(result);
      } catch {
        res.status(500).json({ error: 'Failed to update user role' });
      }
    }
  );

  // Activity audit log (Admin & Manager)
  app.get(
    '/api/activity',
    requireAuth,
    requireRole(['admin', 'manager']),
    async (_req, res) => {
      try {
        const db = await getDatabase();
        res.json({ logs: db.activityLogs.slice(0, 60) });
      } catch {
        res.status(500).json({ error: 'Failed to load activity log' });
      }
    }
  );

  // Unknown API route safeguard
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint not found' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Akademia Pulse server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
