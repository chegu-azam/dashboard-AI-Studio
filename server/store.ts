import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type {
  ActivityLogEntry,
  CohortRecord,
  PortalUser,
  StudentRecord,
  WeeklyTrajectoryPoint,
} from '../src/types/portal.ts';

export interface StoredUserRecord extends PortalUser {
  passwordHash: string;
}

export interface PortalDatabase {
  users: StoredUserRecord[];
  cohorts: CohortRecord[];
  students: StudentRecord[];
  weeklyTrajectory: WeeklyTrajectoryPoint[];
  activityLogs: ActivityLogEntry[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.resolve(DATA_DIR, 'akademia-db.json');

function createInitialSeedDatabase(): PortalDatabase {
  const now = new Date().toISOString();

  const cohorts: CohortRecord[] = [
    {
      id: 'cohort-cs-26',
      code: 'CS-2026',
      name: 'Computer Science Year 2',
      term: 'Semester 1 2026',
      targetScore: 78,
      leadInstructor: 'Dr. Faridah Hassan',
    },
    {
      id: 'cohort-ds-26',
      code: 'DS-2026',
      name: 'Data Analytics Track',
      term: 'Semester 1 2026',
      targetScore: 80,
      leadInstructor: 'Prof. Marcus Tan',
    },
    {
      id: 'cohort-am-26',
      code: 'AM-2026',
      name: 'Applied Mathematics',
      term: 'Semester 1 2026',
      targetScore: 76,
      leadInstructor: 'Dr. Kavitha Subramaniam',
    },
    {
      id: 'cohort-se-26',
      code: 'SE-2026',
      name: 'Software Engineering Studio',
      term: 'Semester 1 2026',
      targetScore: 82,
      leadInstructor: 'En. Razif Abdullah',
    },
  ];

  const students: StudentRecord[] = [
    {
      id: 'stu-1',
      studentCode: 'STU-2601',
      name: 'Aiman Hakim Razak',
      email: 'aiman.razak@akademia.edu',
      cohortId: 'cohort-cs-26',
      averageScore: 88.5,
      attendanceRate: 96,
      status: 'on_track',
      subjects: { mathematics: 86, algorithms: 91, dataSystems: 89, communication: 88 },
      updatedAt: now,
    },
    {
      id: 'stu-2',
      studentCode: 'STU-2602',
      name: 'Nurul Izzah Syafiqah',
      email: 'nurul.izzah@akademia.edu',
      cohortId: 'cohort-ds-26',
      averageScore: 91.2,
      attendanceRate: 98,
      status: 'on_track',
      subjects: { mathematics: 93, algorithms: 89, dataSystems: 94, communication: 89 },
      updatedAt: now,
    },
    {
      id: 'stu-3',
      studentCode: 'STU-2603',
      name: 'Wei Jie Tan',
      email: 'weijie.tan@akademia.edu',
      cohortId: 'cohort-cs-26',
      averageScore: 72.4,
      attendanceRate: 84,
      status: 'needs_review',
      subjects: { mathematics: 70, algorithms: 75, dataSystems: 71, communication: 74 },
      updatedAt: now,
    },
    {
      id: 'stu-4',
      studentCode: 'STU-2604',
      name: 'Priya Nair',
      email: 'priya.nair@akademia.edu',
      cohortId: 'cohort-se-26',
      averageScore: 86.0,
      attendanceRate: 94,
      status: 'on_track',
      subjects: { mathematics: 82, algorithms: 88, dataSystems: 85, communication: 89 },
      updatedAt: now,
    },
    {
      id: 'stu-5',
      studentCode: 'STU-2605',
      name: 'Daniel Lim Zhen',
      email: 'daniel.lim@akademia.edu',
      cohortId: 'cohort-am-26',
      averageScore: 59.8,
      attendanceRate: 71,
      status: 'at_risk',
      subjects: { mathematics: 61, algorithms: 55, dataSystems: 58, communication: 65 },
      updatedAt: now,
    },
    {
      id: 'stu-6',
      studentCode: 'STU-2606',
      name: 'Siti Khadijah Osman',
      email: 'siti.osman@akademia.edu',
      cohortId: 'cohort-ds-26',
      averageScore: 83.4,
      attendanceRate: 92,
      status: 'on_track',
      subjects: { mathematics: 85, algorithms: 80, dataSystems: 86, communication: 83 },
      updatedAt: now,
    },
    {
      id: 'stu-7',
      studentCode: 'STU-2607',
      name: 'Harish Kumar Raj',
      email: 'harish.raj@akademia.edu',
      cohortId: 'cohort-se-26',
      averageScore: 74.1,
      attendanceRate: 86,
      status: 'needs_review',
      subjects: { mathematics: 72, algorithms: 78, dataSystems: 73, communication: 74 },
      updatedAt: now,
    },
    {
      id: 'stu-8',
      studentCode: 'STU-2608',
      name: 'Mei Ling Chong',
      email: 'meiling.chong@akademia.edu',
      cohortId: 'cohort-am-26',
      averageScore: 89.7,
      attendanceRate: 97,
      status: 'on_track',
      subjects: { mathematics: 95, algorithms: 87, dataSystems: 88, communication: 89 },
      updatedAt: now,
    },
    {
      id: 'stu-9',
      studentCode: 'STU-2609',
      name: 'Muhammad Faiz Zulkifli',
      email: 'faiz.zulkifli@akademia.edu',
      cohortId: 'cohort-cs-26',
      averageScore: 63.5,
      attendanceRate: 76,
      status: 'at_risk',
      subjects: { mathematics: 60, algorithms: 62, dataSystems: 64, communication: 68 },
      updatedAt: now,
    },
    {
      id: 'stu-10',
      studentCode: 'STU-2610',
      name: 'Hannah Grace Wong',
      email: 'hannah.wong@akademia.edu',
      cohortId: 'cohort-se-26',
      averageScore: 92.4,
      attendanceRate: 99,
      status: 'on_track',
      subjects: { mathematics: 90, algorithms: 94, dataSystems: 92, communication: 94 },
      updatedAt: now,
    },
    {
      id: 'stu-11',
      studentCode: 'STU-2611',
      name: 'Ariff Danial Yusof',
      email: 'ariff.yusof@akademia.edu',
      cohortId: 'cohort-ds-26',
      averageScore: 76.2,
      attendanceRate: 88,
      status: 'needs_review',
      subjects: { mathematics: 74, algorithms: 75, dataSystems: 79, communication: 77 },
      updatedAt: now,
    },
    {
      id: 'stu-12',
      studentCode: 'STU-2612',
      name: 'Sofia Elena Rahman',
      email: 'sofia.rahman@akademia.edu',
      cohortId: 'cohort-am-26',
      averageScore: 81.8,
      attendanceRate: 91,
      status: 'on_track',
      subjects: { mathematics: 85, algorithms: 79, dataSystems: 80, communication: 83 },
      updatedAt: now,
    },
    {
      id: 'stu-13',
      studentCode: 'STU-2613',
      name: 'Jason Cheah Boon',
      email: 'jason.cheah@akademia.edu',
      cohortId: 'cohort-se-26',
      averageScore: 66.0,
      attendanceRate: 78,
      status: 'at_risk',
      subjects: { mathematics: 64, algorithms: 67, dataSystems: 65, communication: 68 },
      updatedAt: now,
    },
    {
      id: 'stu-14',
      studentCode: 'STU-2614',
      name: 'Amira Batrisyia Kamal',
      email: 'amira.kamal@akademia.edu',
      cohortId: 'cohort-cs-26',
      averageScore: 84.6,
      attendanceRate: 95,
      status: 'on_track',
      subjects: { mathematics: 83, algorithms: 86, dataSystems: 85, communication: 84 },
      updatedAt: now,
    },
  ];

  const weeklyTrajectory: WeeklyTrajectoryPoint[] = [
    // CS-2026
    { week: 'Week 1', weekIndex: 1, cohortId: 'cohort-cs-26', avgScore: 73.2, attendanceRate: 90.0 },
    { week: 'Week 2', weekIndex: 2, cohortId: 'cohort-cs-26', avgScore: 74.8, attendanceRate: 89.5 },
    { week: 'Week 3', weekIndex: 3, cohortId: 'cohort-cs-26', avgScore: 75.5, attendanceRate: 88.0 },
    { week: 'Week 4', weekIndex: 4, cohortId: 'cohort-cs-26', avgScore: 76.1, attendanceRate: 87.2 },
    { week: 'Week 5', weekIndex: 5, cohortId: 'cohort-cs-26', avgScore: 75.8, attendanceRate: 86.5 },
    { week: 'Week 6', weekIndex: 6, cohortId: 'cohort-cs-26', avgScore: 76.9, attendanceRate: 87.8 },
    { week: 'Week 7', weekIndex: 7, cohortId: 'cohort-cs-26', avgScore: 77.1, attendanceRate: 88.2 },
    { week: 'Week 8', weekIndex: 8, cohortId: 'cohort-cs-26', avgScore: 77.3, attendanceRate: 87.8 },

    // DS-2026
    { week: 'Week 1', weekIndex: 1, cohortId: 'cohort-ds-26', avgScore: 78.4, attendanceRate: 94.0 },
    { week: 'Week 2', weekIndex: 2, cohortId: 'cohort-ds-26', avgScore: 79.6, attendanceRate: 93.2 },
    { week: 'Week 3', weekIndex: 3, cohortId: 'cohort-ds-26', avgScore: 80.5, attendanceRate: 93.0 },
    { week: 'Week 4', weekIndex: 4, cohortId: 'cohort-ds-26', avgScore: 81.2, attendanceRate: 92.4 },
    { week: 'Week 5', weekIndex: 5, cohortId: 'cohort-ds-26', avgScore: 82.0, attendanceRate: 92.8 },
    { week: 'Week 6', weekIndex: 6, cohortId: 'cohort-ds-26', avgScore: 82.8, attendanceRate: 93.1 },
    { week: 'Week 7', weekIndex: 7, cohortId: 'cohort-ds-26', avgScore: 83.2, attendanceRate: 92.7 },
    { week: 'Week 8', weekIndex: 8, cohortId: 'cohort-ds-26', avgScore: 83.6, attendanceRate: 92.7 },

    // AM-2026
    { week: 'Week 1', weekIndex: 1, cohortId: 'cohort-am-26', avgScore: 72.0, attendanceRate: 88.0 },
    { week: 'Week 2', weekIndex: 2, cohortId: 'cohort-am-26', avgScore: 73.1, attendanceRate: 87.5 },
    { week: 'Week 3', weekIndex: 3, cohortId: 'cohort-am-26', avgScore: 74.0, attendanceRate: 86.2 },
    { week: 'Week 4', weekIndex: 4, cohortId: 'cohort-am-26', avgScore: 75.2, attendanceRate: 86.8 },
    { week: 'Week 5', weekIndex: 5, cohortId: 'cohort-am-26', avgScore: 75.9, attendanceRate: 86.0 },
    { week: 'Week 6', weekIndex: 6, cohortId: 'cohort-am-26', avgScore: 76.4, attendanceRate: 86.4 },
    { week: 'Week 7', weekIndex: 7, cohortId: 'cohort-am-26', avgScore: 76.8, attendanceRate: 86.1 },
    { week: 'Week 8', weekIndex: 8, cohortId: 'cohort-am-26', avgScore: 77.1, attendanceRate: 86.3 },

    // SE-2026
    { week: 'Week 1', weekIndex: 1, cohortId: 'cohort-se-26', avgScore: 76.5, attendanceRate: 91.5 },
    { week: 'Week 2', weekIndex: 2, cohortId: 'cohort-se-26', avgScore: 77.9, attendanceRate: 90.8 },
    { week: 'Week 3', weekIndex: 3, cohortId: 'cohort-se-26', avgScore: 78.6, attendanceRate: 90.2 },
    { week: 'Week 4', weekIndex: 4, cohortId: 'cohort-se-26', avgScore: 79.1, attendanceRate: 89.5 },
    { week: 'Week 5', weekIndex: 5, cohortId: 'cohort-se-26', avgScore: 79.4, attendanceRate: 89.0 },
    { week: 'Week 6', weekIndex: 6, cohortId: 'cohort-se-26', avgScore: 79.8, attendanceRate: 89.6 },
    { week: 'Week 7', weekIndex: 7, cohortId: 'cohort-se-26', avgScore: 79.5, attendanceRate: 89.4 },
    { week: 'Week 8', weekIndex: 8, cohortId: 'cohort-se-26', avgScore: 79.6, attendanceRate: 89.3 },
  ];

  const activityLogs: ActivityLogEntry[] = [
    {
      id: crypto.randomUUID(),
      actorName: 'System',
      actorEmail: 'system@akademia.edu',
      actorRole: 'admin',
      action: 'Initialized Semester 1 2026 cohort benchmarks',
      target: '4 Cohorts · 14 Students',
      createdAt: now,
    },
  ];

  return {
    users: [],
    cohorts,
    students,
    weeklyTrajectory,
    activityLogs,
  };
}

let cachedDb: PortalDatabase | null = null;
let writeQueue: Promise<void> = Promise.resolve();

async function persistDatabase(db: PortalDatabase): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tempPath = `${DB_FILE}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(db, null, 2), 'utf8');
  await fs.rename(tempPath, DB_FILE);
}

export async function getDatabase(): Promise<PortalDatabase> {
  if (cachedDb) {
    return cachedDb;
  }
  try {
    const raw = await fs.readFile(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as PortalDatabase;
    cachedDb = parsed;
    return cachedDb;
  } catch {
    const initial = createInitialSeedDatabase();
    cachedDb = initial;
    await persistDatabase(initial);
    return cachedDb;
  }
}

export async function mutateDatabase<T>(
  mutator: (db: PortalDatabase) => T | Promise<T>
): Promise<T> {
  let result!: T;
  writeQueue = writeQueue.then(async () => {
    const db = await getDatabase();
    result = await mutator(db);
    await persistDatabase(db);
  });
  await writeQueue;
  return result;
}
