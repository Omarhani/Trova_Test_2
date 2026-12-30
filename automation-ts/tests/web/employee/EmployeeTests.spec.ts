import { test } from '@playwright/test';
import { webTest, param, checkEquals, checkTrue, caseRecords } from '../../base/BaseTest';
import { checkSaved } from '../../../src/records/checkSaved';
import { PendingRequestsPage } from '../../../src/web/pages/PendingRequestsPage';

/** the employee test 1 adds and tests 2 and 3 use (test 3 deletes it) */
const EMPLOYEE = 'employee_one';

interface Employee { name: string; username: string; id: string }

/** names refuse digits: the run stamp's digits as letters (0 = a ... 9 = j) */
const lettersOnly = (value: string): string => value.replace(/\d/g, (d) => String.fromCharCode(97 + Number(d)));

const theEmployee = (): Employee => JSON.parse(caseRecords.mine(EMPLOYEE)) as Employee;

// tests 2 and 3 work on the employee of test 1: when it did not pass they are skipped
// ("Skipped - depends on test 1 (Add a new employee with all required data), which did not pass"), never failed
test.describe.configure({ mode: 'serial' });

webTest('testAddANewEmployeeWithAllRequiredData', async ({ page }) => {
  const firstName = lettersOnly(param('employee_first_name', 'Omar'));
  const secondName = lettersOnly(param('employee_second_name', 'Trova'));
  const userName = param('employee_user_name', 'tc.add.emp+{run}@t2.sa');
  const jobNumber = param('employee_job_number', '{run}');
  const requests = new PendingRequestsPage(page);

  await requests.openFromSideMenu();
  await requests.pressAddEmployee();
  await requests.typeNames(firstName, secondName);
  await requests.typeUserName(userName);
  await requests.typeJobNumber(jobNumber);
  await requests.selectFirstDepartment(param('employee_department', 'Test'));
  await requests.typeJobTitle(param('employee_job_title', 'Accountant'));
  const expected = 'تمت اضافة الموظف بنجاح';
  const toast = await checkSaved(() => requests.save(expected));
  checkEquals('[E1] Toast after saving the new employee', toast, expected);
  caseRecords.madeForAll(EMPLOYEE, JSON.stringify({ name: `${firstName} ${secondName}`, username: userName, id: jobNumber }));
});

webTest('testEditAPendingEmployeesFirstNameAndJobTitle', async ({ page }) => {
  const employee = theEmployee();
  const newFirstName = lettersOnly(param('new_first_name', 'Edited{run}'));
  const newJobTitle = param('new_job_title', 'Senior Accountant');
  const requests = new PendingRequestsPage(page);

  await requests.openFromSideMenu();
  await requests.openIncompleteTab();
  await requests.search(employee.username);
  checkTrue(`The request of ${employee.username} is in the list`, (await requests.rowsOf(employee.username)) > 0);
  await requests.pressEdit(employee.username);
  await requests.replaceFirstName(newFirstName);
  await requests.replaceJobTitle(newJobTitle);
  const expected = 'تم تعديل بيانات الموظف بنجاح';
  const toast = await checkSaved(() => requests.save(expected));
  checkEquals('[E1] Toast after saving the edit', toast, expected);
  caseRecords.madeForAll(EMPLOYEE, JSON.stringify({ ...employee, name: newFirstName }));
});

webTest('testDeleteAPendingRegistrationRequest', async ({ page }) => {
  const employee = theEmployee();
  const requests = new PendingRequestsPage(page);

  await requests.openFromSideMenu();
  await requests.openIncompleteTab();
  await requests.search(employee.username);
  checkTrue(`The request of ${employee.username} is in the list`, (await requests.rowsOf(employee.username)) > 0);
  await requests.pressDelete(employee.username);
  await checkSaved(() => requests.confirmDelete('تم حذف الطلب بنجاح'));
  await requests.search(employee.username);
  checkEquals('[E1] Rows of the deleted request after searching it', await requests.rowsBecomeNone(employee.username), 0);
  checkTrue('[E1] The empty list shows لا يوجد بيانات', await requests.listShowsNoData());
});
