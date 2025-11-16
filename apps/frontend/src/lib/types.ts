export type UserRole = 'ADMIN' | 'MANAGER' | 'EMPLOYEE';

export type TimesheetStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'REVISION_REQUESTED';

export type ProjectStatus = 'ACTIVE' | 'INACTIVE' | 'COMPLETED' | 'ARCHIVED';

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  departmentId?: string;
  department?: Department;
  managerId?: string;
  manager?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Department {
  id: string;
  name: string;
  description?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Project {
  id: string;
  code: string;
  name: string;
  description?: string;
  status: ProjectStatus;
  departmentId?: string;
  department?: Department;
  startDate?: string;
  endDate?: string;
  members?: ProjectMember[];
  createdAt: string;
  updatedAt: string;
}

export interface ProjectMember {
  id: string;
  projectId: string;
  userId: string;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  role?: string;
  hourlyRate?: number;
  createdAt: string;
  updatedAt: string;
}

export interface Timesheet {
  id: string;
  userId: string;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  periodStart: string;
  periodEnd: string;
  status: TimesheetStatus;
  totalHours: number;
  notes?: string;
  rejectionNote?: string;
  submittedAt?: string;
  approvedAt?: string;
  rejectedAt?: string;
  entries?: TimesheetEntry[];
  approvalHistory?: ApprovalHistory[];
  createdAt: string;
  updatedAt: string;
}

export interface TimesheetEntry {
  id: string;
  timesheetId: string;
  projectId: string;
  project: {
    id: string;
    name: string;
    code: string;
  };
  date: string;
  hours: number;
  description?: string;
  taskType?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApprovalHistory {
  id: string;
  timesheetId: string;
  approverId: string;
  approver: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  action: TimesheetStatus;
  comments?: string;
  createdAt: string;
}

export interface PaginationParams {
  page?: number;
  limit?: number;
  search?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
