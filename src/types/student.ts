export type UserRole = 'admin' | 'staff' | 'student';

export interface AuthUser {
  id: number;
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt?: string;
}

export interface Student {
  id: number;
  userId: number | null;
  registerNumber: string;
  name: string;
  email: string;
  department: string;
  year: number;
  phone: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudentStats {
  total: number;
  itCount: number;
  cseCount: number;
  eceCount: number;
  otherCount: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface StudentListResponse {
  data: Student[];
  pagination: PaginationMeta;
}

export interface RegisterPayload {
  name: string;
  registerNumber: string;
  email: string;
  password: string;
  department: string;
  year: number;
  phone: string;
}

export interface StudentFormPayload {
  name: string;
  registerNumber: string;
  email: string;
  department: string;
  year: number;
  phone: string;
}
