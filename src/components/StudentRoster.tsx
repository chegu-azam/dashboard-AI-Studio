import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowUpDown,
  Download,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import type {
  CohortSummary,
  StudentRecord,
  StudentStatus,
  UserRole,
} from '../types/portal';
import { StandingLabel } from './StandingLabel';

interface StudentRosterProps {
  students: StudentRecord[];
  cohorts: CohortSummary[];
  userRole: UserRole;
  token: string;
  initialStatusFilter: 'all' | StudentStatus;
  onStatusFilterChange: (value: 'all' | StudentStatus) => void;
  onMutated: (message: string) => void;
  onExportCsv: () => void;
  openEnrollTrigger: number;
}

type SortField = 'name' | 'averageScore' | 'attendanceRate';

export function StudentRoster({
  students,
  cohorts,
  userRole,
  token,
  initialStatusFilter,
  onStatusFilterChange,
  onMutated,
  onExportCsv,
  openEnrollTrigger,
}: StudentRosterProps) {
  const canEdit = userRole === 'admin' || userRole === 'manager';
  const canDelete = userRole === 'admin';

  const [search, setSearch] = useState('');
  const [cohortFilter, setCohortFilter] = useState('all');
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortAsc, setSortAsc] = useState(true);

  const [selectedStudent, setSelectedStudent] = useState<StudentRecord | null>(null);
  const [showEnrollDrawer, setShowEnrollDrawer] = useState(false);
  const [lastTrigger, setLastTrigger] = useState(openEnrollTrigger);

  if (openEnrollTrigger !== lastTrigger) {
    setLastTrigger(openEnrollTrigger);
    if (canEdit) {
      setShowEnrollDrawer(true);
    }
  }

  // Edit form state
  const [editName, setEditName] = useState('');
  const [editCohortId, setEditCohortId] = useState('');
  const [editAttendance, setEditAttendance] = useState('90');
  const [editMath, setEditMath] = useState('80');
  const [editAlgo, setEditAlgo] = useState('80');
  const [editDataSys, setEditDataSys] = useState('80');
  const [editComm, setEditComm] = useState('80');
  const [editStatus, setEditStatus] = useState<StudentStatus>('on_track');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Enroll form state
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newCohortId, setNewCohortId] = useState(cohorts[0]?.id ?? '');
  const [newAttendance, setNewAttendance] = useState('92');
  const [newMath, setNewMath] = useState('82');
  const [newAlgo, setNewAlgo] = useState('84');
  const [newDataSys, setNewDataSys] = useState('80');
  const [newComm, setNewComm] = useState('85');

  const cohortMap = useMemo(() => {
    const map = new Map<string, CohortSummary>();
    for (const c of cohorts) {
      map.set(c.id, c);
    }
    return map;
  }, [cohorts]);

  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase();
    return students
      .filter((s) => {
        if (cohortFilter !== 'all' && s.cohortId !== cohortFilter) return false;
        if (initialStatusFilter !== 'all' && s.status !== initialStatusFilter) {
          return false;
        }
        if (query) {
          return (
            s.name.toLowerCase().includes(query) ||
            s.studentCode.toLowerCase().includes(query) ||
            s.email.toLowerCase().includes(query)
          );
        }
        return true;
      })
      .sort((a, b) => {
        const dir = sortAsc ? 1 : -1;
        if (sortField === 'name') {
          return a.name.localeCompare(b.name) * dir;
        }
        return (a[sortField] - b[sortField]) * dir;
      });
  }, [students, search, cohortFilter, initialStatusFilter, sortField, sortAsc]);

  const openStudentDrawer = (student: StudentRecord) => {
    setSelectedStudent(student);
    setEditName(student.name);
    setEditCohortId(student.cohortId);
    setEditAttendance(String(student.attendanceRate));
    setEditMath(String(student.subjects.mathematics));
    setEditAlgo(String(student.subjects.algorithms));
    setEditDataSys(String(student.subjects.dataSystems));
    setEditComm(String(student.subjects.communication));
    setEditStatus(student.status);
    setConfirmDeleteId(null);
    setFormError(null);
  };

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(field === 'name');
    }
  };

  const handleUpdateStudent = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedStudent || !canEdit) return;
    setSaving(true);
    setFormError(null);

    try {
      await apiRequest(`/api/students/${selectedStudent.id}`, {
        method: 'PATCH',
        token,
        body: {
          name: editName,
          cohortId: editCohortId,
          attendanceRate: Number(editAttendance),
          status: editStatus,
          subjects: {
            mathematics: Number(editMath),
            algorithms: Number(editAlgo),
            dataSystems: Number(editDataSys),
            communication: Number(editComm),
          },
        },
      });
      setSelectedStudent(null);
      onMutated(`Updated record for ${editName}`);
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'Unable to update student record'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteStudent = async (studentId: string) => {
    if (!canDelete) return;
    setSaving(true);
    setFormError(null);
    try {
      await apiRequest(`/api/students/${studentId}`, {
        method: 'DELETE',
        token,
      });
      setSelectedStudent(null);
      setConfirmDeleteId(null);
      onMutated('Student record removed');
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'Unable to remove student record'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleEnrollStudent = async (event: FormEvent) => {
    event.preventDefault();
    if (!canEdit) return;
    setSaving(true);
    setFormError(null);

    try {
      await apiRequest('/api/students', {
        method: 'POST',
        token,
        body: {
          studentCode: newCode,
          name: newName,
          email: newEmail,
          cohortId: newCohortId || cohorts[0]?.id,
          attendanceRate: Number(newAttendance),
          subjects: {
            mathematics: Number(newMath),
            algorithms: Number(newAlgo),
            dataSystems: Number(newDataSys),
            communication: Number(newComm),
          },
        },
      });
      setShowEnrollDrawer(false);
      setNewCode('');
      setNewName('');
      setNewEmail('');
      onMutated(`Enrolled ${newName}`);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Unable to enroll student');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Search & Filter Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative w-full sm:w-64">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, code, or email"
              aria-label="Search students"
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
            />
          </div>

          <select
            value={cohortFilter}
            onChange={(e) => setCohortFilter(e.target.value)}
            aria-label="Filter roster by cohort"
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
          >
            <option value="all">All Cohorts</option>
            {cohorts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.name}
              </option>
            ))}
          </select>

          <div
            role="group"
            aria-label="Filter roster by standing"
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'on_track', label: 'On Track' },
                { id: 'needs_review', label: 'Needs Review' },
                { id: 'at_risk', label: 'At Risk' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => onStatusFilterChange(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  initialStatusFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </button>

          {canEdit && (
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setNewCohortId(cohorts[0]?.id ?? '');
                setShowEnrollDrawer(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Enroll Student</span>
            </button>
          )}
        </div>
      </div>

      {/* Role Context Notice */}
      {!canEdit && (
        <div className="px-4 py-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-600">
          Viewer access: student roster and assessment profiles are read-only. Contact an
          Admin to request Manager permissions.
        </div>
      )}

      {/* High-Density Student Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredStudents.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-900">
              No student records match your filters
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Try clearing your search query or switching cohort filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCohortFilter('all');
                onStatusFilterChange('all');
              }}
              className="mt-4 px-4 py-2 text-xs font-medium text-[#2563EB] bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors cursor-pointer"
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 pl-5 pr-3">Code</th>
                  <th className="py-3 px-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('name')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      <span>Student</span>
                      <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="py-3 px-3">Cohort</th>
                  <th className="py-3 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('averageScore')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      <span>Mean Score</span>
                      <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="py-3 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('attendanceRate')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      <span>Attendance</span>
                      <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="py-3 pl-3 pr-5">Standing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredStudents.map((student) => {
                  const cohort = cohortMap.get(student.cohortId);
                  return (
                    <tr
                      key={student.id}
                      onClick={() => openStudentDrawer(student)}
                      className="h-11 hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <td className="py-2.5 pl-5 pr-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {student.studentCode}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-slate-900">{student.name}</div>
                        <div className="text-xs text-slate-500">{student.email}</div>
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                        {cohort ? `${cohort.code} · ${cohort.name}` : student.cohortId}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-slate-900">
                        {student.averageScore.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                        {student.attendanceRate.toFixed(1)}%
                      </td>
                      <td className="py-2.5 pl-3 pr-5">
                        <StandingLabel status={student.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inspect / Edit Student Drawer */}
      {selectedStudent && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/35 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Student Academic Profile"
        >
          <div className="w-full max-w-md bg-white h-full border-l border-slate-200 p-6 overflow-y-auto flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
                <div>
                  <p className="text-xs font-mono text-slate-500">
                    {selectedStudent.studentCode} · {selectedStudent.email}
                  </p>
                  <h3 className="text-lg font-semibold text-slate-900 mt-1">
                    {selectedStudent.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedStudent(null)}
                  aria-label="Close drawer"
                  className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleUpdateStudent} className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="edit-student-name"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Student Name
                  </label>
                  <input
                    id="edit-student-name"
                    type="text"
                    disabled={!canEdit}
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white disabled:bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="edit-student-cohort"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Cohort
                    </label>
                    <select
                      id="edit-student-cohort"
                      disabled={!canEdit}
                      value={editCohortId}
                      onChange={(e) => setEditCohortId(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white disabled:bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                    >
                      {cohorts.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="edit-student-status"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Standing
                    </label>
                    <select
                      id="edit-student-status"
                      disabled={!canEdit}
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as StudentStatus)}
                      className="w-full px-3 py-2 text-sm bg-white disabled:bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                    >
                      <option value="on_track">On Track</option>
                      <option value="needs_review">Needs Review</option>
                      <option value="at_risk">At Risk</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="edit-student-attendance"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Attendance Rate (%)
                  </label>
                  <input
                    id="edit-student-attendance"
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    disabled={!canEdit}
                    value={editAttendance}
                    onChange={(e) => setEditAttendance(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white disabled:bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                  />
                </div>

                <div className="pt-2 border-t border-slate-200">
                  <p className="text-xs font-medium text-slate-700 mb-3">
                    Subject Assessment Scores (%)
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="edit-math"
                        className="block text-xs text-slate-600 mb-1"
                      >
                        Mathematics
                      </label>
                      <input
                        id="edit-math"
                        type="number"
                        min={0}
                        max={100}
                        step="0.1"
                        disabled={!canEdit}
                        value={editMath}
                        onChange={(e) => setEditMath(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white disabled:bg-slate-50 border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="edit-algo"
                        className="block text-xs text-slate-600 mb-1"
                      >
                        Algorithms
                      </label>
                      <input
                        id="edit-algo"
                        type="number"
                        min={0}
                        max={100}
                        step="0.1"
                        disabled={!canEdit}
                        value={editAlgo}
                        onChange={(e) => setEditAlgo(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white disabled:bg-slate-50 border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="edit-datasys"
                        className="block text-xs text-slate-600 mb-1"
                      >
                        Data Systems
                      </label>
                      <input
                        id="edit-datasys"
                        type="number"
                        min={0}
                        max={100}
                        step="0.1"
                        disabled={!canEdit}
                        value={editDataSys}
                        onChange={(e) => setEditDataSys(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white disabled:bg-slate-50 border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="edit-comm"
                        className="block text-xs text-slate-600 mb-1"
                      >
                        Communication
                      </label>
                      <input
                        id="edit-comm"
                        type="number"
                        min={0}
                        max={100}
                        step="0.1"
                        disabled={!canEdit}
                        value={editComm}
                        onChange={(e) => setEditComm(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white disabled:bg-slate-50 border border-slate-200 rounded-lg"
                      />
                    </div>
                  </div>
                </div>

                {formError && (
                  <div className="px-3 py-2 text-xs text-[#DC2626] bg-red-50 border border-red-200 rounded-lg">
                    {formError}
                  </div>
                )}

                {canEdit && (
                  <div className="pt-2 flex items-center gap-3">
                    <button
                      type="submit"
                      disabled={saving}
                      className="flex-1 px-4 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                    >
                      {saving ? 'Saving...' : 'Save Changes'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedStudent(null)}
                      className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </form>
            </div>

            {canDelete && (
              <div className="mt-6 pt-4 border-t border-slate-200">
                {confirmDeleteId === selectedStudent.id ? (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-lg space-y-2.5">
                    <p className="text-xs font-medium text-[#DC2626]">
                      Confirm permanent removal of {selectedStudent.name}?
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleDeleteStudent(selectedStudent.id)}
                        className="px-3 py-1.5 text-xs font-medium text-white bg-[#DC2626] hover:bg-red-700 rounded-md cursor-pointer"
                      >
                        Remove Record
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md cursor-pointer"
                      >
                        Keep
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(selectedStudent.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#DC2626] hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Delete Student Record</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Enroll New Student Drawer */}
      {showEnrollDrawer && canEdit && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/35 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Enroll New Student"
        >
          <div className="w-full max-w-md bg-white h-full border-l border-slate-200 p-6 overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <h3 className="text-lg font-semibold text-slate-900">Enroll New Student</h3>
              <button
                type="button"
                onClick={() => setShowEnrollDrawer(false)}
                aria-label="Close enrollment drawer"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleEnrollStudent} className="mt-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="new-stu-code"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Student Code
                  </label>
                  <input
                    id="new-stu-code"
                    type="text"
                    required
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value)}
                    placeholder="STU-2615"
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-stu-cohort"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Cohort
                  </label>
                  <select
                    id="new-stu-cohort"
                    value={newCohortId}
                    onChange={(e) => setNewCohortId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                  >
                    {cohorts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="new-stu-name"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Full Name
                </label>
                <input
                  id="new-stu-name"
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Nurul Huda Ismail"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label
                  htmlFor="new-stu-email"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Student Email
                </label>
                <input
                  id="new-stu-email"
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="nurul.huda@akademia.edu"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label
                  htmlFor="new-stu-att"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Initial Attendance (%)
                </label>
                <input
                  id="new-stu-att"
                  type="number"
                  min={0}
                  max={100}
                  step="0.1"
                  required
                  value={newAttendance}
                  onChange={(e) => setNewAttendance(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                />
              </div>

              <div className="pt-2 border-t border-slate-200 grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Mathematics</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    required
                    value={newMath}
                    onChange={(e) => setNewMath(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Algorithms</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    required
                    value={newAlgo}
                    onChange={(e) => setNewAlgo(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Data Systems</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    required
                    value={newDataSys}
                    onChange={(e) => setNewDataSys(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Communication</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    required
                    value={newComm}
                    onChange={(e) => setNewComm(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              {formError && (
                <div className="px-3 py-2 text-xs text-[#DC2626] bg-red-50 border border-red-200 rounded-lg">
                  {formError}
                </div>
              )}

              <div className="pt-2 flex items-center gap-3">
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 px-4 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                >
                  {saving ? 'Enrolling...' : 'Confirm Enrollment'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowEnrollDrawer(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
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
