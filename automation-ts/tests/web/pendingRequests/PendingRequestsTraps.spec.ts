import { webTest as test, param, checkEquals, checkTrue, caseRecords, runRecords } from '../../base/BaseTest';
import { SideMenu } from '../../../src/web/pages/SideMenu';
import { ADDED_TOAST, deleteEmployee, EDITED_TOAST, editEmployee, EMPLOYEE } from '../employee/employeeSteps';
import { employeeToAdd, KEPT_EMPLOYEE, nameWithoutDigits, readAddedRow, readEditedEmployee, saveNewEmployee } from './pendingRequestSteps';

/**
 * Wrong-on-purpose twins of the registration request tests: the same steps on their own employee, the last check's
 * expected value made wrong - each must FAIL on that value. The Delete trap still deletes, so the traps leave nothing.
 */
const WRONG = ' - wrong on purpose';

test.describe.configure({ mode: 'serial' });

test('testAddANewEmployeeWithAllRequiredDataTrap', async ({ page }) => {
  const requests = await new SideMenu(page).openRegistrationRequests();
  const employee = employeeToAdd();
  await saveNewEmployee(requests, employee,
    ['testEditAPendingEmployeesFirstNameAndJobTitleTrap', 'testDeleteAPendingRegistrationRequestTrap']);
  const toast = await requests.toastAfterSave(ADDED_TOAST);
  checkTrue('The Add employee form closes after Save', await requests.drawerClosed());
  const row = await readAddedRow(requests, employee);
  checkEquals('Rows for the added user name', row.rows, 1);
  checkEquals('The success message after Save', toast, ADDED_TOAST + WRONG);
});

test('testEditAPendingEmployeesFirstNameAndJobTitleTrap', async ({ page }) => {
  const requests = await new SideMenu(page).openRegistrationRequests();
  const userName = caseRecords.mine(EMPLOYEE);
  const firstName = nameWithoutDigits(param('new_first_name', 'Edited{run}'));
  const jobTitle = param('new_job_title', 'Senior Accountant');
  const saved = await editEmployee(requests, userName, firstName, jobTitle, EDITED_TOAST);
  checkEquals('The success message after Save', saved.toast, EDITED_TOAST);
  const seen = await readEditedEmployee(requests, userName, firstName, param('employee_second_name', 'Trova'), jobTitle);
  checkEquals('The saved job title', seen.jobTitle, jobTitle + WRONG);
});

test('testDeleteAPendingRegistrationRequestTrap', async ({ page }) => {
  const requests = await new SideMenu(page).openRegistrationRequests();
  const userName = caseRecords.mine(EMPLOYEE);
  const seen = await deleteEmployee(requests, userName, 0);
  if (seen.rowsAfter === 0) runRecords.forget(KEPT_EMPLOYEE, userName);
  checkEquals('Rows for the deleted user name after a new search', seen.rowsAfter, 0);
  checkEquals('Rows in the whole list after the new search', await requests.allRowsBecome(0), 1);
});

test('testKan429TestCase1CodeSignInTrap', async ({ page }) => {
  const requests = await new SideMenu(page).openRegistrationRequests();
  checkTrue('The Registration Requests table shows', await requests.requestsTableShown());
  checkEquals('Rows of pending requests shown', await requests.pendingRowsShown(), 0);
});
