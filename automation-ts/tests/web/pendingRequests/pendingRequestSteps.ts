import { caseRecords, param, runRecords } from '../../base/BaseTest';
import { NewEmployee, PendingRequestsPage } from '../../../src/web/pages/PendingRequestsPage';
import { EMPLOYEE, fillNewEmployee, findInIncomplete } from '../employee/employeeSteps';

/** the kind an added employee is kept under until its test deletes it */
export const KEPT_EMPLOYEE = 'employee';

/** the case's values for the employee to add */
export function employeeToAdd(): NewEmployee {
  return {
    firstName: param('employee_first_name', 'Omar'),
    lastName: param('employee_second_name', 'Trova'),
    userName: param('employee_user_name', 'tc.add.emp+{run}@t2.sa'),
    jobNumber: param('employee_job_number', '{run}'),
    department: param('employee_department', 'Test'),
    jobTitle: param('employee_job_title', 'Accountant'),
  };
}

/** fills the form, saves, and hands the employee on right after Save (it may be saved even when a check fails) */
export async function saveNewEmployee(requests: PendingRequestsPage, employee: NewEmployee, handTo: string[]): Promise<void> {
  await fillNewEmployee(requests, employee);
  await requests.clickSave();
  runRecords.keep(KEPT_EMPLOYEE, employee.userName);
  handTo.forEach((test) => caseRecords.made(test, EMPLOYEE, employee.userName));
}

/** What the list shows for a saved employee */
export interface RowSeen {
  rows: number;
  name: string;
  jobNumber: string;
  department: string;
}

/** searches the added employee and reads its row */
export async function readAddedRow(requests: PendingRequestsPage, employee: NewEmployee): Promise<RowSeen> {
  await findInIncomplete(requests, employee.userName);
  return {
    rows: await requests.rowCountBecomes(employee.userName, 1),
    name: await requests.nameBecomes(employee.userName, fullName(employee.firstName, employee.lastName)),
    jobNumber: await requests.jobNumberBecomes(employee.userName, employee.jobNumber),
    department: await requests.departmentBecomes(employee.userName, employee.department),
  };
}

/** What the app holds for an edited employee */
export interface EditedSeen {
  name: string;
  firstName: string;
  jobTitle: string;
}

/** searches the edited employee again and reads its saved values from the row and the opened form */
export async function readEditedEmployee(requests: PendingRequestsPage, userName: string, firstName: string, secondName: string,
                                         jobTitle: string): Promise<EditedSeen> {
  await findInIncomplete(requests, userName);
  const name = await requests.nameBecomes(userName, fullName(firstName, secondName));
  await requests.openEditEmployee(userName);
  const seen = { name, firstName: await requests.firstNameInForm(firstName), jobTitle: await requests.jobTitleInForm(jobTitle) };
  await requests.closeForm();
  return seen;
}

export function fullName(firstName: string, secondName: string): string {
  return `${firstName} ${secondName}`;
}

/** the app refuses digits in a name: the run's stamp in letters (0 = a ... 9 = j), still new every run */
export function nameWithoutDigits(name: string): string {
  return name.replace(/\d/g, (d) => 'abcdefghij'[Number(d)]);
}
