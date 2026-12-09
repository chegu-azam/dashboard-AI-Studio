import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  ClipboardList,
  GraduationCap,
  LogOut,
  Menu,
  Plus,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { ActivityLogView } from './components/ActivityLogView';
import { AnalyticsOverview } from './components/AnalyticsOverview';
import { AuthGateway } from './components/AuthGateway';
import { CohortsView } from './components/CohortsView';
import { formatRoleLabel } from './components/StandingLabel';
import { StudentRoster } from './components/StudentRoster';
import { TeamRolesView } from './components/TeamRolesView';
import { apiRequest } from './lib/api';
import type {
  AuthStatus,
  DashboardPayload,
  PortalUser,
  StudentStatus,
} from './types/portal';

type ActiveView = 'overview' | 'roster' | 'cohorts' | 'roles' | 'activity';

export default function App() {
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<PortalUser | null>(null);

  const [activeView, setActiveView] = useState<ActiveView>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [cohortId, setCohortId] = useState('all');
  const [timeframe, setTimeframe] = useState<'4w' | '8w'>('8w');
  const [statusFilter, setStatusFilter] = useState<'all' | StudentStatus>('all');

  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [loadingDashboard, setLoadingDashboard] = useState(false);
  const [dashboardError, setDashboardError] = useState<string | null>(null);
  const [enrollTrigger, setEnrollTrigger] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 3200);
  }, []);

  useEffect(() => {
    let active = true;
    apiRequest<AuthStatus>('/api/auth/status')
      .then((res) => {
        if (active) setAuthStatus(res);
      })
      .catch(() => {
        if (active) setAuthStatus({ hasAdmin: true, hasEnvAdminCode: false });
      });
    return () => {
      active = false;
    };
  }, []);

  const loadDashboard = useCallback(async () => {
    if (!token) return;
    setLoadingDashboard(true);
    setDashboardError(null);
    try {
      const params = new URLSearchParams({
        cohortId,
        timeframe,
        status: statusFilter,
      });
      const payload = await apiRequest<DashboardPayload>(
        `/api/dashboard?${params.toString()}`,
        { token }
      );
      setDashboard(payload);
    } catch (error) {
      setDashboardError(
        error instanceof Error ? error.message : 'Unable to load dashboard data'
      );
    } finally {
      setLoadingDashboard(false);
    }
  }, [token, cohortId, timeframe, statusFilter]);

  useEffect(() => {
    if (token) {
      loadDashboard();
    }
  }, [token, loadDashboard]);

  const handleAuthenticated = (nextToken: string, nextUser: PortalUser) => {
    setToken(nextToken);
    setUser(nextUser);
    setActiveView('overview');
  };

  const handleSignOut = () => {
    setToken(null);
    setUser(null);
    setDashboard(null);
    apiRequest<AuthStatus>('/api/auth/status')
      .then(setAuthStatus)
      .catch(() => {});
  };

  const handleExportCsv = () => {
    if (!dashboard || dashboard.students.length === 0) return;
    const headers = [
      'Student Code',
      'Name',
      'Email',
      'Cohort ID',
      'Mean Score (%)',
      'Attendance (%)',
      'Standing',
    ];
    const rows = dashboard.students.map((s) => [
      s.studentCode,
      `"${s.name.replaceAll('"', '""')}"`,
      s.email,
      s.cohortId,
      s.averageScore.toFixed(1),
      s.attendanceRate.toFixed(1),
      s.status,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `akademia-students-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Exported student analytics CSV');
  };

  if (!authStatus) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="text-sm text-slate-500">Loading Akademia Pulse...</div>
      </div>
    );
  }

  if (!token || !user) {
    return (
      <AuthGateway authStatus={authStatus} onAuthenticated={handleAuthenticated} />
    );
  }

  const navItems: Array<{
    id: ActiveView;
    label: string;
    icon: typeof BarChart3;
    visible: boolean;
  }> = [
    { id: 'overview', label: 'Overview', icon: BarChart3, visible: true },
    { id: 'roster', label: 'Student Roster', icon: Users, visible: true },
    { id: 'cohorts', label: 'Cohorts', icon: BookOpen, visible: true },
    {
      id: 'roles',
      label: 'Team & Roles',
      icon: Shield,
      visible: user.role === 'admin',
    },
    {
      id: 'activity',
      label: 'Activity Log',
      icon: ClipboardList,
      visible: user.role === 'admin' || user.role === 'manager',
    },
  ];

  const viewTitleMap: Record<ActiveView, string> = {
    overview: 'Analytics Overview',
    roster: 'Student Roster',
    cohorts: 'Academic Cohorts',
    roles: 'Team & Roles',
    activity: 'Activity Log',
  };

  const canModifyStudents = user.role === 'admin' || user.role === 'manager';

  const sidebarContent = (
    <div className="h-full flex flex-col justify-between bg-white border-r border-slate-200 p-5">
      <div>
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#2563EB] text-white flex items-center justify-center shrink-0">
              <GraduationCap className="w-4 h-4" aria-hidden="true" />
            </div>
            <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
              Akademia Pulse
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation"
            className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="mt-7 space-y-1" aria-label="Primary navigation">
          {navItems
            .filter((item) => item.visible)
            .map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveView(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-blue-50 text-[#2563EB]'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
        </nav>
      </div>

      <div className="pt-4 border-t border-slate-200 space-y-3">
        <div className="px-1">
          <p className="text-sm font-medium text-slate-900 truncate">{user.name}</p>
          <p className="text-xs text-slate-500 truncate mt-0.5">{user.email}</p>
          <p className="text-xs font-medium text-[#2563EB] mt-1">
            Role · {formatRoleLabel(user.role)}
          </p>
        </div>

        <button
          type="button"
          onClick={handleSignOut}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Desktop Sidebar (256px) */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden bg-slate-900/35 flex">
          <div className="w-64 h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* 3-Zone Top Bar */}
        <header className="bg-white border-b border-slate-200 px-4 sm:px-8 h-16 flex items-center justify-between gap-8 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-slate-500 whitespace-nowrap">Portal</span>
              <span className="text-slate-300" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-slate-900 truncate">
                {viewTitleMap[activeView]}
              </h1>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-6 text-xs text-slate-500 whitespace-nowrap">
            <span>Semester 1 2026</span>
            <span aria-hidden="true">·</span>
            <span>Access · {formatRoleLabel(user.role)}</span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {canModifyStudents ? (
              <button
                type="button"
                onClick={() => {
                  setActiveView('roster');
                  setEnrollTrigger((v) => v + 1);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Enroll Student</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={!dashboard || dashboard.students.length === 0}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Export CSV
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1440px] w-full mx-auto">
          {activeView === 'overview' && (
            <AnalyticsOverview
              data={dashboard}
              loading={loadingDashboard}
              error={dashboardError}
              cohortId={cohortId}
              timeframe={timeframe}
              statusFilter={statusFilter}
              onCohortChange={setCohortId}
              onTimeframeChange={setTimeframe}
              onStatusFilterChange={setStatusFilter}
              onExportCsv={handleExportCsv}
              onRetry={loadDashboard}
              onOpenRosterWithStatus={(status) => {
                setStatusFilter(status);
                setActiveView('roster');
              }}
            />
          )}

          {activeView === 'roster' && (
            <StudentRoster
              students={dashboard?.students ?? []}
              cohorts={dashboard?.cohorts ?? []}
              userRole={user.role}
              token={token}
              initialStatusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              onMutated={(msg) => {
                showToast(msg);
                loadDashboard();
              }}
              onExportCsv={handleExportCsv}
              openEnrollTrigger={enrollTrigger}
            />
          )}

          {activeView === 'cohorts' && (
            <CohortsView
              cohorts={dashboard?.cohorts ?? []}
              userRole={user.role}
              token={token}
              onSelectCohortOverview={(selectedId) => {
                setCohortId(selectedId);
                setActiveView('overview');
              }}
              onMutated={(msg) => {
                showToast(msg);
                loadDashboard();
              }}
            />
          )}

          {activeView === 'roles' && user.role === 'admin' && (
            <TeamRolesView
              token={token}
              currentUser={user}
              onUserUpdated={(updated) => setUser(updated)}
              onNotify={showToast}
            />
          )}

          {activeView === 'activity' &&
            (user.role === 'admin' || user.role === 'manager') && (
              <ActivityLogView token={token} />
            )}
        </main>
      </div>

      {/* Confirmation Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 text-xs font-medium text-white bg-slate-900 rounded-lg shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
