import { PageQuery } from '../../models';

export interface EmployeeQuery extends PageQuery {
  departmentId?: string | null;
  position?: string | null;
}

export interface Employee {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  departmentId: string;
  position: string;
  hireDate: string;
  salary: number | null;
}

export interface EmployeeRequest {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  departmentId: string;
  position: string;
  hireDate: string;
  salary?: number | null;
}

export interface UpdateEmployeeRequest {
  firstName: string;
  lastName: string;
  phoneNumber: string;
  departmentId: string;
  position: string;
  hireDate: string;
  salary?: number | null;
}
