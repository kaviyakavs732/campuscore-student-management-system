import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  LogOut,
  Menu,
  Pencil,
  Plus,
  Search,
  Shield,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { DeleteModal } from '../components/DeleteModal.tsx';
import { RoleAccessPanel } from '../components/RoleAccessPanel.tsx';
import { StudentModal } from '../components/StudentModal.tsx';
import { ToastContainer, type ToastMessage } from '../components/Toast.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { api, getApiErrorMessage } from '../lib/api.ts';
import type {
  PaginationMeta,
  Student,
  StudentFormPayload,
  StudentListResponse,
  StudentStats,
} from '../types/student.ts';

type ActiveSection = 'directory' | 'access';

const DEPARTMENT_FILTER_OPTIONS = [
  { value: '', label: 'All Departments' },
  { value: 'IT', label: 'IT' },
  { value: 'CSE', label: 'CSE' },
  { value: 'ECE', label: 'ECE' },
  { value: 'EEE', label: 'EEE' },
  { value: 'MECH', label: 'MECH' },
  { value: 'CIVIL', label: 'CIVIL' },
  { value: 'AI&DS', label: 'AI&DS' },
  { value: 'OTHER', label: 'Other Departments' },
];

export function DashboardPage() {
  const { user, studentProfile, logout, refreshProfile } = useAuth();
  const [activeSection, setActiveSection] = useState<ActiveSection>('directory');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Stats & list state
  const [stats, setStats] = useState<StudentStats>({
    total: 0,
    itCount: 0,
    cseCount: 0,
    eceCount: 0,
    otherCount: 0,
  });
  const [students, setStudents] = useState<Student[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  // Search & filter state
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [yearFilter, setYearFilter] = useState<string>('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [modalSubmitting, setModalSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Delete state
  const [deletingStudent, setDeletingStudent] = useState<Student | null>(null);
  const [deletingInProgress, setDeletingInProgress] = useState(false);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((type: 'success' | 'error', text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Debounce search input (300ms)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const fetchStats = useCallback(async () => {
    try {
      const response = await api.get<StudentStats>('/students/stats');
      setStats(response.data);
    } catch {
      // Errors handled on main table fetch
    }
  }, []);

  const fetchStudents = useCallback(async () => {
    setLoadingList(true);
    setListError(null);
    try {
      const response = await api.get<StudentListResponse>('/students', {
        params: {
          search: debouncedSearch || undefined,
          department: departmentFilter || undefined,
          year: yearFilter || undefined,
          page,
          limit,
        },
      });
      setStudents(response.data.data);
      setPagination(response.data.pagination);
    } catch (err) {
      setListError(getApiErrorMessage(err, 'Unable to load student records.'));
    } finally {
      setLoadingList(false);
    }
  }, [debouncedSearch, departmentFilter, yearFilter, page, limit]);

  useEffect(() => {
    void fetchStats();
  }, [fetchStats]);

  useEffect(() => {
    void fetchStudents();
  }, [fetchStudents]);

  const canManageAll = user?.role === 'admin' || user?.role === 'staff';
  const hasActiveFilters = Boolean(searchInput.trim() || departmentFilter || yearFilter);

  const clearAllFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setDepartmentFilter('');
    setYearFilter('');
    setPage(1);
  };

  const openCreateModal = () => {
    setModalMode('create');
    setEditingStudent(null);
    setModalError(null);
    setModalOpen(true);
  };

  const openEditModal = (student: Student) => {
    setModalMode('edit');
    setEditingStudent(student);
    setModalError(null);
    setModalOpen(true);
  };

  const handleModalSubmit = async (payload: StudentFormPayload) => {
    setModalSubmitting(true);
    setModalError(null);
    try {
      if (modalMode === 'create') {
        await api.post('/students', payload);
        notify('success', `Added ${payload.name} (${payload.registerNumber}).`);
      } else if (editingStudent) {
        await api.put(`/students/${editingStudent.id}`, payload);
        notify('success', `Updated ${payload.name} (${payload.registerNumber}).`);
      }
      setModalOpen(false);
      await Promise.all([fetchStudents(), fetchStats(), refreshProfile()]);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Unable to save student record.');
      setModalError(msg);
      notify('error', msg);
    } finally {
      setModalSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingStudent) return;
    setDeletingInProgress(true);
    try {
      await api.delete(`/students/${deletingStudent.id}`);
      notify('success', `Deleted ${deletingStudent.name} (${deletingStudent.registerNumber}).`);
      setDeletingStudent(null);
      await Promise.all([fetchStudents(), fetchStats()]);
    } catch (err) {
      notify('error', getApiErrorMessage(err, 'Unable to delete student record.'));
    } finally {
      setDeletingInProgress(false);
    }
  };

  const statCards = useMemo(
    () => [
      {
        label: 'Total Students',
        value: stats.total,
        filterValue: '',
        active: departmentFilter === '',
      },
      {
        label: 'IT Department',
        value: stats.itCount,
        filterValue: 'IT',
        active: departmentFilter === 'IT',
      },
      {
        label: 'CSE Department',
        value: stats.cseCount,
        filterValue: 'CSE',
        active: departmentFilter === 'CSE',
      },
      {
        label: 'ECE Department',
        value: stats.eceCount,
        filterValue: 'ECE',
        active: departmentFilter === 'ECE',
      },
      {
        label: 'Other Departments',
        value: stats.otherCount,
        filterValue: 'OTHER',
        active: departmentFilter === 'OTHER',
      },
    ],
    [stats, departmentFilter],
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <GraduationCap className="h-4 w-4" />
            </div>
            <span className="font-display text-base font-semibold tracking-tight text-slate-900">
              CampusCore
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Primary navigation">
          <button
            type="button"
            onClick={() => {
              setActiveSection('directory');
              setSidebarOpen(false);
            }}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
              activeSection === 'directory'
                ? 'bg-indigo-50 text-indigo-700'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Users className="h-4 w-4 shrink-0" />
            Student Directory
          </button>

          {user?.role === 'admin' && (
            <button
              type="button"
              onClick={() => {
                setActiveSection('access');
                setSidebarOpen(false);
              }}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                activeSection === 'access'
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Shield className="h-4 w-4 shrink-0" />
              Access Control
            </button>
          )}
        </nav>

        <div className="border-t border-slate-200 p-4">
          <div className="mb-3">
            <p className="truncate text-sm font-medium text-slate-900">{user?.name}</p>
            <p className="truncate text-xs text-slate-500">{user?.email}</p>
            <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
              <UserCheck className="h-3.5 w-3.5 text-indigo-600" />
              <span className="capitalize">{user?.role} account</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-3.5 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-xs text-slate-500">
                CampusCore / {activeSection === 'directory' ? 'Student Directory' : 'Access Control'}
              </p>
              <h1 className="truncate text-lg font-semibold text-slate-900">
                {activeSection === 'directory' ? 'Student Management' : 'Role Management'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeSection === 'directory' && canManageAll && (
              <button
                type="button"
                onClick={openCreateModal}
                className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700 whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                Add Student
              </button>
            )}
            {activeSection === 'directory' && !canManageAll && studentProfile && (
              <button
                type="button"
                onClick={() => openEditModal(studentProfile)}
                className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Pencil className="h-4 w-4" />
                Edit My Record
              </button>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-4 sm:p-8">
          {activeSection === 'access' && user?.role === 'admin' ? (
            <RoleAccessPanel currentUserId={user.id} onNotify={notify} />
          ) : (
            <>
              <section
                aria-label="Department summary metrics"
                className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
              >
                {statCards.map((card) => (
                  <button
                    key={card.label}
                    type="button"
                    onClick={() => {
                      setDepartmentFilter(card.filterValue);
                      setPage(1);
                    }}
                    className={`rounded-xl border bg-white p-4 text-left transition-colors ${
                      card.active
                        ? 'border-indigo-600 ring-1 ring-indigo-600'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <p className="text-xs font-medium text-slate-500">{card.label}</p>
                    <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                      {card.value}
                    </p>
                  </button>
                ))}
              </section>

              <section className="rounded-xl border border-slate-200 bg-white">
                <div className="border-b border-slate-200 p-4 sm:p-5">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="relative flex-1 lg:max-w-md">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="search"
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                        placeholder="Search by name, register no, email, or department (IT, CSE...)"
                        aria-label="Search students"
                        className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <select
                        aria-label="Filter by department"
                        value={departmentFilter}
                        onChange={(e) => {
                          setDepartmentFilter(e.target.value);
                          setPage(1);
                        }}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-600 focus:outline-none"
                      >
                        {DEPARTMENT_FILTER_OPTIONS.map((opt) => (
                          <option key={opt.value || 'ALL'} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>

                      <select
                        aria-label="Filter by year of study"
                        value={yearFilter}
                        onChange={(e) => {
                          setYearFilter(e.target.value);
                          setPage(1);
                        }}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-600 focus:outline-none"
                      >
                        <option value="">All Years</option>
                        <option value="1">Year 1</option>
                        <option value="2">Year 2</option>
                        <option value="3">Year 3</option>
                        <option value="4">Year 4</option>
                      </select>

                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={clearAllFilters}
                          className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
                        >
                          Clear Filters
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <p className="tabular-nums">
                      Showing <span className="font-medium text-slate-800">{students.length}</span>{' '}
                      of <span className="font-medium text-slate-800">{pagination.total}</span>{' '}
                      matching student records
                    </p>
                    {!canManageAll && (
                      <p>
                        Read-only directory view · You may update your own student profile record.
                      </p>
                    )}
                  </div>
                </div>

                {listError && (
                  <div className="m-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {listError}
                  </div>
                )}

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Student ID</th>
                        <th className="px-5 py-3">Student Name</th>
                        <th className="px-5 py-3">Register Number</th>
                        <th className="px-5 py-3">Email</th>
                        <th className="px-5 py-3">Department</th>
                        <th className="px-5 py-3">Year</th>
                        <th className="px-5 py-3">Phone Number</th>
                        <th className="px-5 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {loadingList ? (
                        Array.from({ length: 5 }).map((_, idx) => (
                          <tr key={idx} className="animate-pulse">
                            <td className="px-5 py-3.5">
                              <div className="h-4 w-10 rounded bg-slate-200" />
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="h-4 w-32 rounded bg-slate-200" />
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="h-4 w-24 rounded bg-slate-200" />
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="h-4 w-40 rounded bg-slate-200" />
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="h-4 w-12 rounded bg-slate-200" />
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="h-4 w-12 rounded bg-slate-200" />
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="h-4 w-28 rounded bg-slate-200" />
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="ml-auto h-4 w-16 rounded bg-slate-200" />
                            </td>
                          </tr>
                        ))
                      ) : students.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="px-6 py-12 text-center">
                            <p className="text-sm font-medium text-slate-900">
                              {hasActiveFilters
                                ? 'No students match your current search or filter criteria.'
                                : 'No student records have been added yet.'}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {hasActiveFilters
                                ? 'Try clearing filters or searching by register number, name, or department.'
                                : 'Add the first student record to start tracking department rosters.'}
                            </p>
                            <div className="mt-4 flex justify-center gap-3">
                              {hasActiveFilters ? (
                                <button
                                  type="button"
                                  onClick={clearAllFilters}
                                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                >
                                  Clear Filters
                                </button>
                              ) : (
                                canManageAll && (
                                  <button
                                    type="button"
                                    onClick={openCreateModal}
                                    className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
                                  >
                                    Add First Student
                                  </button>
                                )
                              )}
                            </div>
                          </td>
                        </tr>
                      ) : (
                        students.map((student) => {
                          const canEditRow =
                            canManageAll ||
                            (student.userId !== null && student.userId === user?.id);

                          return (
                            <tr key={student.id} className="hover:bg-slate-50/75">
                              <td className="px-5 py-3 font-mono text-xs tabular-nums text-slate-500">
                                #{student.id}
                              </td>
                              <td className="px-5 py-3 font-medium text-slate-900">
                                {student.name}
                              </td>
                              <td className="px-5 py-3 font-mono text-xs tabular-nums text-slate-700">
                                {student.registerNumber}
                              </td>
                              <td className="px-5 py-3 text-slate-600">{student.email}</td>
                              <td className="px-5 py-3 font-mono text-xs font-medium text-slate-800">
                                {student.department}
                              </td>
                              <td className="px-5 py-3 font-mono text-xs tabular-nums text-slate-700">
                                Year {student.year}
                              </td>
                              <td className="px-5 py-3 font-mono text-xs tabular-nums text-slate-700">
                                {student.phone}
                              </td>
                              <td className="px-5 py-3 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  {canEditRow && (
                                    <button
                                      type="button"
                                      onClick={() => openEditModal(student)}
                                      aria-label={`Edit ${student.name}`}
                                      className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-indigo-600"
                                    >
                                      <Pencil className="h-4 w-4" />
                                    </button>
                                  )}
                                  {canManageAll && (
                                    <button
                                      type="button"
                                      onClick={() => setDeletingStudent(student)}
                                      aria-label={`Delete ${student.name}`}
                                      className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-red-600"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  )}
                                  {!canEditRow && !canManageAll && (
                                    <span className="text-xs text-slate-400">View only</span>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 px-5 py-3.5 sm:flex-row">
                  <div className="flex items-center gap-2 text-xs text-slate-600">
                    <span>Rows per page</span>
                    <select
                      aria-label="Rows per page"
                      value={limit}
                      onChange={(e) => {
                        setLimit(Number(e.target.value));
                        setPage(1);
                      }}
                      className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700"
                    >
                      <option value={10}>10</option>
                      <option value={25}>25</option>
                      <option value={50}>50</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs tabular-nums text-slate-600">
                      Page {pagination.page} of {pagination.totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={pagination.page <= 1 || loadingList}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      Prev
                    </button>
                    <button
                      type="button"
                      disabled={pagination.page >= pagination.totalPages || loadingList}
                      onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                      className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      Next
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </section>
            </>
          )}
        </main>
      </div>

      <StudentModal
        open={modalOpen}
        mode={modalMode}
        initialStudent={editingStudent}
        submitting={modalSubmitting}
        errorMessage={modalError}
        onClose={() => setModalOpen(false)}
        onSubmit={handleModalSubmit}
      />

      <DeleteModal
        student={deletingStudent}
        deleting={deletingInProgress}
        onCancel={() => setDeletingStudent(null)}
        onConfirm={handleConfirmDelete}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
