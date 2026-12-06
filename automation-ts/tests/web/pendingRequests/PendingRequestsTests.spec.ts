import { webTest as test, param, checkEquals, checkTrue, caseRecords, runRecords } from '../../base/BaseTest';
import { SideMenu } from '../../../src/web/pages/SideMenu';
import { ADDED_TOAST, deleteEmployee, EDITED_TOAST, editEmployee, EMPLOYEE } from '../employee/employeeSteps';
import { employeeToAdd, fullName, KEPT_EMPLOYEE, nameWithoutDigits, readAddedRow, readEditedEmployee, saveNewEmployee } from './pendingRequestSteps';

// Edit and Delete use the employee Add made: one chain, a failed Add skips them
test.describe.configure({ mode: 'serial' });

test('testAddANewEmployeeWithAllRequiredData', async ({ page }) => {
  const requests = await new SideMenu(page).openRegistrationRequests();
  const employee = employeeToAdd();
  await saveNewEmployee(requests, employee, ['testEditAPendingEmployeesFirstNameAndJobTitle', 'testDeleteAPendingRegistrationRequest']);
  checkEquals('The success message after Save', await requests.toastAfterSave(ADDED_TOAST), ADDED_TOAST);
  checkTrue('The Add employee form closes after Save', await requests.drawerClosed());
  const row = await readAddedRow(requests, employee);
  checkEquals('Rows for the added user name', row.rows, 1);
  checkEquals('The name in the list', row.name, fullName(employee.firstName, employee.lastName));
  checkEquals('The job number in the list', row.jobNumber, employee.jobNumber);
  checkEquals('The department in the list (upper and lower case read as the same)', row.department.toLowerCase(), employee.department.toLowerCase());
});

test('testEditAPendingEmployeesFirstNameAndJobTitle', async ({ page }) => {
  const requests = await new SideMenu(page).openRegistrationRequests();
  const userName = caseRecords.mine(EMPLOYEE);
  const firstName = nameWithoutDigits(param('new_first_name', 'Edited{run}'));
  const jobTitle = param('new_job_title', 'Senior Accountant');
  const secondName = param('employee_second_name', 'Trova');
  const saved = await editEmployee(requests, userName, firstName, jobTitle, EDITED_TOAST);
  checkEquals('The success message after Save', saved.toast, EDITED_TOAST);
  checkTrue('The Edit employee form closes after Save', saved.drawerClosed);
  const seen = await readEditedEmployee(requests, userName, firstName, secondName, jobTitle);
  checkEquals('The name in the list after the edit', seen.name, fullName(firstName, secondName));
  checkEquals('The saved first name', seen.firstName, firstName);
  checkEquals('The saved job title', seen.jobTitle, jobTitle);
});

test('testDeleteAPendingRegistrationRequest', async ({ page }) => {
  const requests = await new SideMenu(page).openRegistrationRequests();
  const userName = caseRecords.mine(EMPLOYEE);
  const seen = await deleteEmployee(requests, userName, 0);
  checkEquals('Rows for the deleted user name after a new search', seen.rowsAfter, 0);
  checkEquals('Rows in the whole list after the new search', await requests.allRowsBecome(0), 0);
  runRecords.forget(KEPT_EMPLOYEE, userName);
});

test('testKan429TestCase1CodeSignIn', async ({ page }) => {
  const requests = await new SideMenu(page).openRegistrationRequests();
  checkTrue('The Registration Requests table shows', await requests.requestsTableShown());
  checkTrue('The table lists pending requests (rows shown)', (await requests.pendingRowsShown()) > 0);
});
