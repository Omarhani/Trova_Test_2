import { webTest as test, param, checkEquals, checkTrue, caseRecords } from '../../base/BaseTest';
import { checkSaved } from '../../../src/records/checkSaved';
import { PendingRequestsPage } from '../../../src/web/pages/PendingRequestsPage';

const EMPLOYEE = 'employee';
const DEPENDS = 'Skipped - depends on test 1 (Add a new employee with all required data), which did not pass';

/** names refuse digits: the run stamp's digits become letters (0 = a ... 9 = j) */
const lettersOnly = (text: string): string => text.replace(/\d/g, (d) => String.fromCharCode(97 + Number(d)));

/** the employee test 1 added in this run; skipped when it did not pass */
function addedEmployee(): string {
  const userName = caseRecords.named(undefined, undefined, EMPLOYEE);
  test.skip(userName === undefined, DEPENDS);
  return userName as string;
}

test.describe('Employee 3', () => {
  test.describe.configure({ mode: 'serial' });

  test('testAddANewEmployeeWithAllRequiredData', async ({ page }) => {
    const userName = param('employee_user_name', 'tc.add.emp+{run}@t2.sa');
    const requests = new PendingRequestsPage(page);
    // Step 1: Open طلبات التسجيل from the side menu
    await requests.openFromSideMenu();
    // Step 2: Press اضافة موظف
    await requests.openAddEmployee();
    // Step 3: Type first name and second name
    await requests.typeNames(param('employee_first_name', 'Omar'), param('employee_second_name', 'Trova'));
    // Step 4: Type a new user name
    await requests.typeUserName(userName);
    // Step 5: Type a new job number
    await requests.typeJobNumber(param('employee_job_number', '{run}'));
    // Step 6: search and select first department
    await requests.selectFirstDepartment(param('employee_department', 'Test'));
    // Step 7: Type a job title
    await requests.typeJobTitle(param('employee_job_title', 'Accountant'));
    // Step 8: Press حفظ
    const expected = 'تمت اضافة الموظف بنجاح';
    const toast = await checkSaved(() => requests.save(expected));
    checkEquals('[E1] Toast after saving the new employee', toast, expected);
    caseRecords.madeForAll(EMPLOYEE, userName);
  });

  test('testEditAPendingEmployeesFirstNameAndJobTitle', async ({ page }) => {
    const userName = addedEmployee();
    const requests = new PendingRequestsPage(page);
    // Step 1: open the "طلبات التسجيل" page
    await requests.openPage();
    // Step 2: click the tab "غير مستكمل"
    await requests.openIncompleteTab();
    // Step 3-4: search the employee's user name and press Enter
    await requests.search(userName);
    // Step 5: click Edit in that employee's row
    await requests.openEdit(userName);
    // Step 6-7: clear First name and enter the new one
    await requests.clearFirstName();
    await requests.typeFirstName(lettersOnly(param('new_first_name', 'Edited{run}')));
    // Step 8-9: clear Job title and enter the new one
    await requests.clearJobTitle();
    await requests.typeJobTitle(param('new_job_title', 'Senior Accountant'));
    // Step 10: click حفظ
    const expected = 'تم تعديل بيانات الموظف بنجاح';
    const toast = await checkSaved(() => requests.save(expected));
    checkEquals('[E1] Toast after saving the edit', toast, expected);
  });

  test('testDeleteAPendingRegistrationRequest', async ({ page }) => {
    const userName = addedEmployee();
    const requests = new PendingRequestsPage(page);
    // Step 1: Open طلبات التسجيل
    await requests.openFromSideMenu();
    // Step 2: click "غير مستكمل"
    await requests.openIncompleteTab();
    // Step 3: Search the added employee
    await requests.search(userName);
    // Step 4: Press Delete on that row
    await requests.pressDelete(userName);
    // Step 5: Press confirm in the dialog
    await checkSaved(() => requests.confirmDelete());
    // Step 6: Search the added employee again
    await requests.search(userName);
    checkTrue('[E1] Empty table shows for the deleted employee', await requests.listIsEmptyFor(userName), 'the employee is still listed');
  });
});
