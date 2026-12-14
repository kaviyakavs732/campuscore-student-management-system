import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { Student, StudentFormPayload } from '../types/student.ts';

interface StudentModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  initialStudent: Student | null;
  submitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSubmit: (payload: StudentFormPayload) => Promise<void>;
}

const DEPARTMENTS = ['IT', 'CSE', 'ECE', 'EEE', 'MECH', 'CIVIL', 'AI&DS', 'OTHER'];

export function StudentModal({
  open,
  mode,
  initialStudent,
  submitting,
  errorMessage,
  onClose,
  onSubmit,
}: StudentModalProps) {
  const [name, setName] = useState('');
  const [registerNumber, setRegisterNumber] = useState('');
  const [email, setEmail] = useState('');
  const [departmentSelect, setDepartmentSelect] = useState('IT');
  const [customDepartment, setCustomDepartment] = useState('');
  const [year, setYear] = useState(1);
  const [phone, setPhone] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setValidationError(null);
    if (mode === 'edit' && initialStudent) {
      setName(initialStudent.name);
      setRegisterNumber(initialStudent.registerNumber);
      setEmail(initialStudent.email);
      const upperDept = initialStudent.department.toUpperCase();
      if (DEPARTMENTS.includes(upperDept) && upperDept !== 'OTHER') {
        setDepartmentSelect(upperDept);
        setCustomDepartment('');
      } else {
        setDepartmentSelect('OTHER');
        setCustomDepartment(upperDept);
      }
      setYear(initialStudent.year);
      setPhone(initialStudent.phone);
    } else {
      setName('');
      setRegisterNumber('');
      setEmail('');
      setDepartmentSelect('IT');
      setCustomDepartment('');
      setYear(1);
      setPhone('');
    }
  }, [open, mode, initialStudent]);

  if (!open) {
    return null;
  }

  const resolvedDepartment =
    departmentSelect === 'OTHER' ? customDepartment.trim().toUpperCase() : departmentSelect;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setValidationError(null);

    if (name.trim().length < 2) {
      setValidationError('Student name must be at least 2 characters.');
      return;
    }
    if (!/^[A-Za-z0-9\-_]{3,30}$/.test(registerNumber.trim())) {
      setValidationError('Register number must be 3–30 alphanumeric, hyphen, or underscore characters.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setValidationError('Please provide a valid email address.');
      return;
    }
    if (resolvedDepartment.length < 2) {
      setValidationError('Please enter a valid department code.');
      return;
    }
    if (phone.replace(/\D/g, '').length < 7) {
      setValidationError('Phone number must contain at least 7 digits.');
      return;
    }

    await onSubmit({
      name: name.trim(),
      registerNumber: registerNumber.trim().toUpperCase(),
      email: email.trim().toLowerCase(),
      department: resolvedDepartment,
      year: Number(year),
      phone: phone.trim(),
    });
  };

  const displayError = validationError || errorMessage;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 id="student-modal-title" className="text-lg font-semibold text-slate-900">
            {mode === 'create' ? 'Add Student Record' : 'Edit Student Record'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-indigo-600"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          {displayError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {displayError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="student-name" className="mb-1.5 block text-xs font-medium text-slate-700">
                Student Name
              </label>
              <input
                id="student-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ananya Krishnan"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              />
            </div>

            <div>
              <label htmlFor="student-reg" className="mb-1.5 block text-xs font-medium text-slate-700">
                Register Number
              </label>
              <input
                id="student-reg"
                type="text"
                required
                value={registerNumber}
                onChange={(e) => setRegisterNumber(e.target.value.toUpperCase())}
                placeholder="22IT104"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              />
            </div>

            <div>
              <label htmlFor="student-phone" className="mb-1.5 block text-xs font-medium text-slate-700">
                Phone Number
              </label>
              <input
                id="student-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="student-email" className="mb-1.5 block text-xs font-medium text-slate-700">
                Email Address
              </label>
              <input
                id="student-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ananya@campus.edu"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              />
            </div>

            <div>
              <label htmlFor="student-dept" className="mb-1.5 block text-xs font-medium text-slate-700">
                Department
              </label>
              <select
                id="student-dept"
                value={departmentSelect}
                onChange={(e) => setDepartmentSelect(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept === 'OTHER' ? 'Other Department' : dept}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="student-year" className="mb-1.5 block text-xs font-medium text-slate-700">
                Year of Study
              </label>
              <select
                id="student-year"
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
                <option value={1}>Year 1</option>
                <option value={2}>Year 2</option>
                <option value={3}>Year 3</option>
                <option value={4}>Year 4</option>
              </select>
            </div>

            {departmentSelect === 'OTHER' && (
              <div className="sm:col-span-2">
                <label htmlFor="student-custom-dept" className="mb-1.5 block text-xs font-medium text-slate-700">
                  Department Code
                </label>
                <input
                  id="student-custom-dept"
                  type="text"
                  required
                  value={customDepartment}
                  onChange={(e) => setCustomDepartment(e.target.value.toUpperCase())}
                  placeholder="BIOTECH"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                />
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {submitting ? 'Saving...' : mode === 'create' ? 'Save Student' : 'Update Student'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
