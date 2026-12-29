import { webTest as test, param, checkEquals, checkTrue, caseRecords, runRecords } from '../../base/BaseTest';
import { checkChange } from '../../../src/records/checkChange';
import { SideMenu } from '../../../src/web/pages/SideMenu';
import { ADDED_TOAST, EDITED_TOAST, EMPLOYEE, findInIncomplete } from '../employee/employeeSteps';
import { employeeToAdd, fullName, KEPT_EMPLOYEE, nameWithoutDigits, readAddedRow, saveNewEmployee } from './pendingRequestSteps';

// Edit and Delete use the employee Add made: one chain, a failed Add skips them
// ("Skipped - depends on test 1 (Add a new employee with all required data), which did not pass")
test.describe.configure({ mode: 'serial' });

test('testAddANewEmployeeWithAllRequiredData', async ({ page }) => {
  const requests = await new SideMenu(page).openRegistrationRequests();
  const employee = employeeToAdd();
  await checkChange([{ what: 'Rows for the added user name', read: (want) => requests.rowCountBecomes(employee.userName, want), before: 0, after: 1 }],
    async () => {
      await saveNewEmployee(requests, employee, ['testEditAPendingEmployeesFirstNameAndJobTitle', 'testDeleteAPendingRegistrationRequest']);
      checkEquals('[E1] The message after Save', await requests.toastAfterSave(ADDED_TOAST), ADDED_TOAST);
      // Check changed: read right after Save, inside the add, before the list is searched again
      checkTrue('The Add employee form closes after Save', await requests.drawerClosed());
    },
    () => findInIncomplete(requests, employee.userName));
  const row = await readAddedRow(requests, employee);
  checkEquals('The name in the list', row.name, fullName(employee.firstName, employee.lastName));
  checkEquals('The job number in the list', row.jobNumber, employee.jobNumber);
  checkEquals('The department in the list (upper and lower case read as the same)', row.department.toLowerCase(), employee.department.toLowerCase());
});

test('testEditAPendingEmployeesFirstNameAndJobTitle', async ({ page }) => {
  const requests = await new SideMenu(page).openRegistrationRequests();
  const userName = caseRecords.mine(EMPLOYEE);
  const oldFirstName = param('employee_first_name', 'Omar');
  const oldJobTitle = param('employee_job_title', 'Accountant');
  // the app refuses digits in a name: the run's stamp is typed in letters, and the same text is checked
  const firstName = nameWithoutDigits(param('new_first_name', 'Edited{run}'));
  const jobTitle = param('new_job_title', 'Senior Accountant');
  // Check changed: the first name is checked as it was typed (the run's stamp in letters, as the app refuses digits), whole, in its own form field
  await checkChange([
    { what: 'The saved first name', read: (want) => requests.savedFirstName(userName, want), before: oldFirstName, after: firstName },
    { what: 'The saved job title', read: (want) => requests.savedJobTitle(userName, want), before: oldJobTitle, after: jobTitle }],
    async () => {
      await requests.openEditEmployee(userName);
      await requests.typeFirstName(firstName);
      await requests.typeJobTitle(jobTitle);
      await requests.clickSave();
      checkEquals('[E1] The message after Save', await requests.toastAfterSave(EDITED_TOAST), EDITED_TOAST);
      checkTrue('The Edit employee form closes after Save', await requests.drawerClosed());
    },
    () => findInIncomplete(requests, userName));
  checkEquals('The saved first name, read again after a new search', await requests.savedFirstName(userName, firstName), firstName);
});

test('testDeleteAPendingRegistrationRequest', async ({ page }) => {
  const requests = await new SideMenu(page).openRegistrationRequests();
  const userName = caseRecords.mine(EMPLOYEE);
  // Check changed: the empty table is read as no row left for this employee after a new search (own record only)
  await checkChange([{ what: '[E1] Rows for the user name (empty table)', read: (want) => requests.rowCountBecomes(userName, want), before: 1, after: 0 }],
    async () => {
      await requests.clickDelete(userName);
      await requests.confirmMessageText();
      await requests.clickOk();
    },
    () => findInIncomplete(requests, userName));
  runRecords.forget(KEPT_EMPLOYEE, userName);
});
