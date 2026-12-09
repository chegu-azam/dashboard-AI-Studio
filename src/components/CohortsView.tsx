import { useState, type FormEvent } from 'react';
import { Plus, X } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { CohortSummary, UserRole } from '../types/portal';

interface CohortsViewProps {
  cohorts: CohortSummary[];
  userRole: UserRole;
  token: string;
  onSelectCohortOverview: (cohortId: string) => void;
  onMutated: (message: string) => void;
}

export function CohortsView({
  cohorts,
  userRole,
  token,
  onSelectCohortOverview,
  onMutated,
}: CohortsViewProps) {
  const isAdmin = userRole === 'admin';
  const [showCreate, setShowCreate] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [term, setTerm] = useState('Semester 1 2026');
  const [leadInstructor, setLeadInstructor] = useState('');
  const [targetScore, setTargetScore] = useState('78');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    if (!isAdmin) return;
    setSaving(true);
    setError(null);

    try {
      await apiRequest('/api/cohorts', {
        method: 'POST',
        token,
        body: {
          code,
          name,
          term,
          leadInstructor,
          targetScore: Number(targetScore),
        },
      });
      setShowCreate(false);
      setCode('');
      setName('');
      setLeadInstructor('');
      onMutated(`Created cohort ${code.toUpperCase()}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create cohort');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Academic Cohorts &amp; Benchmarks
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Track cohort target thresholds, attendance health, and faculty leads
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              setError(null);
              setShowCreate(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add Cohort</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {cohorts.map((cohort) => (
          <div
            key={cohort.id}
            className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5"
          >
            <div>
              <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
                <span className="font-mono font-medium text-slate-700">
                  {cohort.code}
                </span>
                <span>{cohort.term}</span>
              </div>
              <h3 className="text-lg font-semibold text-slate-900 mt-1.5">
                {cohort.name}
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                Lead Instructor · {cohort.leadInstructor}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-100">
              <div>
                <p className="text-xs text-slate-500">Students</p>
                <p className="text-base font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                  {cohort.studentCount}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Mean / Target</p>
                <p className="text-base font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                  {cohort.meanScore.toFixed(1)}% / {cohort.targetScore}%
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Attendance</p>
                <p className="text-base font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                  {cohort.meanAttendance.toFixed(1)}%
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              <span className="text-xs text-slate-500 tabular-nums">
                {cohort.flaggedCount} flagged for support
              </span>
              <button
                type="button"
                onClick={() => onSelectCohortOverview(cohort.id)}
                className="text-xs font-medium text-[#2563EB] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Inspect Analytics
              </button>
            </div>
          </div>
        ))}
      </div>

      {showCreate && isAdmin && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/35 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Create New Cohort"
        >
          <div className="w-full max-w-md bg-white h-full border-l border-slate-200 p-6 overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <h3 className="text-lg font-semibold text-slate-900">Create New Cohort</h3>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                aria-label="Close modal"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Cohort Code
                </label>
                <input
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="AI-2026"
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Cohort Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Applied AI Systems"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Academic Term
                </label>
                <input
                  type="text"
                  required
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Lead Instructor
                </label>
                <input
                  type="text"
                  required
                  value={leadInstructor}
                  onChange={(e) => setLeadInstructor(e.target.value)}
                  placeholder="Dr. Syazwan Ali"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Target Benchmark (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.5"
                  required
                  value={targetScore}
                  onChange={(e) => setTargetScore(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                />
              </div>

              {error && (
                <div className="px-3 py-2 text-xs text-[#DC2626] bg-red-50 border border-red-200 rounded-lg">
                  {error}
                </div>
              )}

              <div className="pt-2 flex items-center gap-3">
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 px-4 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  {saving ? 'Creating...' : 'Create Cohort'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
