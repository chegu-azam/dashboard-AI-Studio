export type UserRole = 'admin' | 'manager' | 'viewer';

export type StudentStatus = 'on_track' | 'needs_review' | 'at_risk';

export interface PortalUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface SubjectScores {
  mathematics: number;
  algorithms: number;
  dataSystems: number;
  communication: number;
}

export interface CohortRecord {
  id: string;
  code: string;
  name: string;
  term: string;
  targetScore: number;
  leadInstructor: string;
}

export interface StudentRecord {
  id: string;
  studentCode: string;
  name: string;
  email: string;
  cohortId: string;
  averageScore: number;
  attendanceRate: number;
  status: StudentStatus;
  subjects: SubjectScores;
  updatedAt: string;
}

export interface WeeklyTrajectoryPoint {
  week: string;
  weekIndex: number;
  cohortId: string;
  avgScore: number;
  attendanceRate: number;
}

export interface AggregatedTrajectoryPoint {
  week: string;
  avgScore: number;
  attendanceRate: number;
  targetScore: number;
}

export interface SubjectMasteryPoint {
  subject: string;
  average: number;
  target: number;
}

export interface StandingBreakdownItem {
  status: StudentStatus;
  label: string;
  count: number;
  percentage: number;
}

export interface CohortSummary extends CohortRecord {
  studentCount: number;
  meanScore: number;
  meanAttendance: number;
  flaggedCount: number;
}

export interface DashboardKpis {
  totalStudents: number;
  activeCohorts: number;
  meanScore: number;
  targetBenchmark: number;
  meanAttendance: number;
  flaggedCount: number;
}

export interface DashboardPayload {
  kpis: DashboardKpis;
  trajectory: AggregatedTrajectoryPoint[];
  subjectMastery: SubjectMasteryPoint[];
  standingBreakdown: StandingBreakdownItem[];
  cohorts: CohortSummary[];
  students: StudentRecord[];
}

export interface ActivityLogEntry {
  id: string;
  actorName: string;
  actorEmail: string;
  actorRole: UserRole;
  action: string;
  target: string;
  createdAt: string;
}

export interface AuthStatus {
  hasAdmin: boolean;
  hasEnvAdminCode: boolean;
}
