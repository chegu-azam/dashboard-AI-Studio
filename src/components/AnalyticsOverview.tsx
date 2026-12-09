import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, RotateCcw } from 'lucide-react';
import type { DashboardPayload, StudentStatus } from '../types/portal';
import { StandingLabel } from './StandingLabel';

interface AnalyticsOverviewProps {
  data: DashboardPayload | null;
  loading: boolean;
  error: string | null;
  cohortId: string;
  timeframe: '4w' | '8w';
  statusFilter: 'all' | StudentStatus;
  onCohortChange: (value: string) => void;
  onTimeframeChange: (value: '4w' | '8w') => void;
  onStatusFilterChange: (value: 'all' | StudentStatus) => void;
  onExportCsv: () => void;
  onRetry: () => void;
  onOpenRosterWithStatus: (status: StudentStatus) => void;
}

export function AnalyticsOverview({
  data,
  loading,
  error,
  cohortId,
  timeframe,
  statusFilter,
  onCohortChange,
  onTimeframeChange,
  onStatusFilterChange,
  onExportCsv,
  onRetry,
  onOpenRosterWithStatus,
}: AnalyticsOverviewProps) {
  if (error) {
    return (
      <div className="bg-white border border-red-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Unable to load analytics overview
          </h2>
          <p className="text-sm text-slate-600 mt-1">{error}</p>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label htmlFor="overview-cohort-filter" className="sr-only">
              Filter by cohort
            </label>
            <select
              id="overview-cohort-filter"
              value={cohortId}
              onChange={(e) => onCohortChange(e.target.value)}
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
            >
              <option value="all">All Cohorts</option>
              {data?.cohorts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
          </div>

          <div
            role="group"
            aria-label="Timeframe filter"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
          >
            <button
              type="button"
              onClick={() => onTimeframeChange('4w')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                timeframe === '4w'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Last 4 Weeks
            </button>
            <button
              type="button"
              onClick={() => onTimeframeChange('8w')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                timeframe === '8w'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Full Term (8w)
            </button>
          </div>

          <div
            role="group"
            aria-label="Academic standing filter"
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
          >
            {(
              [
                { id: 'all', label: 'All Standing' },
                { id: 'on_track', label: 'On Track' },
                { id: 'needs_review', label: 'Needs Review' },
                { id: 'at_risk', label: 'At Risk' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onStatusFilterChange(item.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === item.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onExportCsv}
          disabled={!data || data.students.length === 0}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* 4 KPI Summary Cards */}
      {loading || !data ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="bg-white border border-slate-200 rounded-xl p-5 h-[116px] animate-pulse"
            >
              <div className="h-3 w-28 bg-slate-200 rounded" />
              <div className="h-7 w-20 bg-slate-200 rounded mt-3" />
              <div className="h-3 w-32 bg-slate-100 rounded mt-3" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Enrolled Students</p>
            <p className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {data.kpis.totalStudents}
            </p>
            <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
              {data.kpis.activeCohorts} active{' '}
              {data.kpis.activeCohorts === 1 ? 'cohort' : 'cohorts'}
              <span aria-hidden="true"> · </span>
              Semester 1 2026
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Mean Assessment Score</p>
            <p className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {data.kpis.meanScore.toFixed(1)}%
            </p>
            <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
              Target {data.kpis.targetBenchmark.toFixed(1)}%
              <span aria-hidden="true"> · </span>
              <span
                className={
                  data.kpis.meanScore >= data.kpis.targetBenchmark
                    ? 'text-[#16A34A] font-medium'
                    : 'text-[#D97706] font-medium'
                }
              >
                {data.kpis.meanScore >= data.kpis.targetBenchmark ? '+' : ''}
                {(data.kpis.meanScore - data.kpis.targetBenchmark).toFixed(1)} pts
              </span>
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Attendance Rate</p>
            <p className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {data.kpis.meanAttendance.toFixed(1)}%
            </p>
            <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
              85.0% threshold
              <span aria-hidden="true"> · </span>
              <span
                className={
                  data.kpis.meanAttendance >= 85
                    ? 'text-[#16A34A] font-medium'
                    : 'text-[#DC2626] font-medium'
                }
              >
                {data.kpis.meanAttendance >= 85 ? 'Nominal' : 'Below Threshold'}
              </span>
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Flagged for Support</p>
            <p className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {data.kpis.flaggedCount}
            </p>
            <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
              Needs Review &amp; At Risk
              <span aria-hidden="true"> · </span>
              {data.kpis.totalStudents > 0
                ? `${Math.round((data.kpis.flaggedCount / data.kpis.totalStudents) * 100)}% of selection`
                : '0% of selection'}
            </p>
          </div>
        </div>
      )}

      {/* Primary Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Trajectory Area Chart */}
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Score &amp; Attendance Trajectory
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Weekly cohort assessment averages vs attendance continuity
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#2563EB]" aria-hidden="true" />
                Assessment
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0EA5E9]" aria-hidden="true" />
                Attendance
              </span>
            </div>
          </div>

          <div className="h-[290px] w-full">
            {loading || !data ? (
              <div className="w-full h-full bg-slate-50 rounded-lg animate-pulse" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={data.trajectory}
                  margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="scoreFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563EB" stopOpacity={0.18} />
                      <stop offset="95%" stopColor="#2563EB" stopOpacity={0.01} />
                    </linearGradient>
                    <linearGradient id="attendanceFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0EA5E9" stopOpacity={0.14} />
                      <stop offset="95%" stopColor="#0EA5E9" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="week"
                    tick={{ fontSize: 12, fill: '#64748B' }}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[50, 100]}
                    tick={{ fontSize: 12, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    unit="%"
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                      boxShadow: '0 4px 12px rgba(15, 23, 42, 0.06)',
                    }}
                    formatter={(value: unknown, name: unknown) => [
                      `${Number(value).toFixed(1)}%`,
                      String(name),
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="avgScore"
                    name="Assessment Score"
                    stroke="#2563EB"
                    strokeWidth={2}
                    fill="url(#scoreFill)"
                  />
                  <Area
                    type="monotone"
                    dataKey="attendanceRate"
                    name="Attendance Rate"
                    stroke="#0EA5E9"
                    strokeWidth={2}
                    fill="url(#attendanceFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Subject Mastery Bar Chart */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <div className="mb-5">
            <h2 className="text-base font-semibold text-slate-900">
              Subject Mastery Distribution
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Mean student score by curriculum pillar vs cohort target
            </p>
          </div>

          <div className="h-[290px] w-full">
            {loading || !data ? (
              <div className="w-full h-full bg-slate-50 rounded-lg animate-pulse" />
            ) : data.students.length === 0 ? (
              <div className="w-full h-full flex flex-col items-center justify-center text-center p-6 border border-dashed border-slate-200 rounded-lg">
                <p className="text-sm font-medium text-slate-800">
                  No students match current filters
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Reset the standing or cohort filter to inspect subject distributions.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onCohortChange('all');
                    onStatusFilterChange('all');
                  }}
                  className="mt-3 px-3 py-1.5 text-xs font-medium text-[#2563EB] bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors cursor-pointer"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.subjectMastery}
                  margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="subject"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 12, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                    formatter={(value: unknown, name: unknown) => [
                      `${Number(value).toFixed(1)}%`,
                      String(name),
                    ]}
                  />
                  <Bar
                    dataKey="average"
                    name="Mean Score"
                    fill="#2563EB"
                    radius={[6, 6, 0, 0]}
                    barSize={26}
                  />
                  <Bar
                    dataKey="target"
                    name="Benchmark"
                    fill="#CBD5E1"
                    radius={[6, 6, 0, 0]}
                    barSize={18}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Standing Breakdown & Cohort Snapshot */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <h2 className="text-base font-semibold text-slate-900">
            Academic Standing Breakdown
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Click any standing tier to filter the student roster directly
          </p>

          <div className="mt-5 space-y-4">
            {data?.standingBreakdown.map((item) => {
              const barColor =
                item.status === 'on_track'
                  ? 'bg-[#16A34A]'
                  : item.status === 'needs_review'
                    ? 'bg-[#D97706]'
                    : 'bg-[#DC2626]';
              return (
                <button
                  key={item.status}
                  type="button"
                  onClick={() => onOpenRosterWithStatus(item.status)}
                  className="w-full text-left p-3 rounded-lg border border-slate-200 hover:border-slate-300 hover:bg-slate-50/70 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-4">
                    <StandingLabel status={item.status} />
                    <span className="text-xs font-mono tabular-nums text-slate-700">
                      {item.count} {item.count === 1 ? 'student' : 'students'} ·{' '}
                      {item.percentage}%
                    </span>
                  </div>
                  <div className="mt-2.5 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${barColor} rounded-full transition-all duration-200`}
                      style={{ width: `${item.percentage}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <h2 className="text-base font-semibold text-slate-900">
            Cohort Performance Summary
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Enrollment, mean score, and support flags across academic tracks
          </p>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pr-4">Cohort</th>
                  <th className="py-2.5 px-3 text-right">Students</th>
                  <th className="py-2.5 px-3 text-right">Mean Score</th>
                  <th className="py-2.5 px-3 text-right">Attendance</th>
                  <th className="py-2.5 pl-3 text-right">Flagged</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {data?.cohorts.map((cohort) => (
                  <tr
                    key={cohort.id}
                    onClick={() =>
                      onCohortChange(cohortId === cohort.id ? 'all' : cohort.id)
                    }
                    className={`h-11 transition-colors cursor-pointer ${
                      cohortId === cohort.id
                        ? 'bg-blue-50/70'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-2.5 pr-4">
                      <div className="font-medium text-slate-900">{cohort.name}</div>
                      <div className="text-xs text-slate-500 font-mono">
                        {cohort.code} · {cohort.leadInstructor}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {cohort.studentCount}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-slate-900">
                      {cohort.meanScore.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {cohort.meanAttendance.toFixed(1)}%
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-slate-700">
                      {cohort.flaggedCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
