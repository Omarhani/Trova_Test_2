import { Page } from '@playwright/test';
import { webTest, param, checkEquals, checkTrue, caseRecords } from '../../base/BaseTest';
import { checkSaved } from '../../../src/records/checkSaved';
import { PendingRequestsPage } from '../../../src/web/pages/PendingRequestsPage';

/**
 * Employee 2: one pending employee through its life on طلبات التسجيل - added (test 1), edited (test 2), deleted (test 3).
 * Test 1 hands the employee on by its user name; tests 2 and 3 use that same employee and test 3 removes it.
 */
webTest.describe.configure({ mode: 'serial' });

const EMPLOYEE = 'employee_one';
const DEPENDS = 'Skipped - depends on test 1 (Add a new employee with all required data), which did not pass';

/** a name the app takes: every digit turned into a letter, so it stays unique for the run */
function namePart(value: string): string {
  return value.replace(/[0-9]/g, (d) => String.fromCharCode(97 + Number(d)));
}

/** the employee test 1 added in this run; the test is skipped, naming test 1, when there is none */
function addedEmployee(): string {
  const userName = caseRecords.named(undefined, undefined, EMPLOYEE);
  webTest.skip(userName === undefined, DEPENDS);
  return userName as string;
}

webTest('testAddANewEmployeeWithAllRequiredData', async ({ page }) => {
  const firstName = param('employee_first_name', 'Omar');
  const secondName = param('employee_second_name', 'Trova');
  const userName = param('employee_user_name', 'tc.add.emp+{run:10}@t2.sa');
  const jobNumber = param('employee_job_number', '{run:10}');
  const department = param('employee_department', 'Test');
  const jobTitle = param('employee_job_title', 'Accountant');
  const requests = new PendingRequestsPage(page);
  // Step 1: Open طلبات التسجيل (Registration requests) from the side menu
  await requests.openFromSideMenu();
  // Step 2: Press اضافة موظف (Add employee)
  await requests.pressAddEmployee();
  // Step 3: Type first name and second name
  await requests.typeNames(firstName, secondName);
  // Step 4: Type a new user name (e-mail) not used before
  await requests.typeUserName(userName);
  // Step 5: Type a new job number
  await requests.typeJobNumber(jobNumber);
  // Step 6: search and select first <employee_department> from department
  await requests.selectFirstDepartment(department);
  // Step 7: Type a job title
  await requests.typeJobTitle(jobTitle);
  // Step 8: Press حفظ (Save)
  const expected = param('added_message', 'تمت اضافة الموظف بنجاح');
  const message = await checkSaved(() => requests.save(expected));
  checkEquals('[E1] Toast after saving the new employee', message, expected);
  caseRecords.madeForAll(EMPLOYEE, userName);
});

webTest("testEditAPendingEmployeeSFirstNameAndJobTitle", async ({ page }) => {
  const userName = addedEmployee();
  // the app takes no digits in a name: the run stamp's digits become letters (0 -> a ... 9 -> j)
  const newFirstName = namePart(param('new_first_name', 'Edited{run:11}'));
  const newJobTitle = param('new_job_title', 'Senior Accountant');
  const requests = new PendingRequestsPage(page);
  // Step 1: open the "طلبات التسجيل" page
  await requests.openFromSideMenu();
  // Step 2: click the tab "غير مستكمل"
  await requests.openIncompleteTab();
  // Step 3: search "{employee_user_name}" in "TABLE"
  await requests.typeSearch(userName);
  // Step 4: press "Enter"
  await requests.pressEnterInSearch(userName);
  // Step 5: click "Edit" in the row with "{employee_user_name}"
  await requests.pressEditOf(userName);
  // Steps 6-7: clear "First name", enter the new first name
  await requests.clearFirstName();
  await requests.typeFirstName(newFirstName);
  // Steps 8-9: clear "Job title", enter the new job title
  await requests.clearJobTitle();
  await requests.typeJobTitle(newJobTitle);
  // Step 10: click the "حفظ" button
  const expected = param('edited_message', 'تم تعديل بيانات الموظف بنجاح');
  const message = await checkSaved(() => requests.save(expected));
  checkEquals('[E1] Toast after saving the edited employee', message, expected);
});

webTest('testDeleteAPendingRegistrationRequest', async ({ page }) => {
  const { requests, userName } = await deleteAndSearchAgain(page);
  checkTrue('[E1] Empty table - the list shows لا يوجد بيانات', await requests.showsNoData());
  checkEquals('[E1] Empty table - the deleted request is no longer listed', await requests.requestCount(userName, 0), 0);
});

/** the wrong-on-purpose twin (block parameter trap=true): the same steps, its last check expects the deleted request still listed */
webTest('testDeleteAPendingRegistrationRequestTrap', async ({ page }) => {
  const { requests, userName } = await deleteAndSearchAgain(page);
  checkTrue('[E1] Empty table - the list shows لا يوجد بيانات', await requests.showsNoData());
  checkEquals('[E1] Empty table - the deleted request is no longer listed (wrong on purpose)', await requests.requestCount(userName, 1), 1);
});

/** steps 1-6 of "Delete a pending registration request": the request seen, deleted, confirmed and searched again */
async function deleteAndSearchAgain(page: Page): Promise<{ requests: PendingRequestsPage; userName: string }> {
  const userName = addedEmployee();
  const requests = new PendingRequestsPage(page);
  // Step 1: Open طلبات التسجيل
  await requests.openFromSideMenu();
  // Step 2: click "غير مستكمل"
  await requests.openIncompleteTab();
  // Step 3: Search the added employee
  await requests.typeSearch(userName);
  await requests.pressEnterInSearch(userName);
  checkEquals('Before the delete: the request is listed once', await requests.requestCount(userName, 1), 1);
  // Step 4: Press Delete on that row
  await requests.pressDeleteOf(userName);
  // Step 5: Press confirm in the dialog
  await checkSaved(() => requests.confirmDelete(param('deleted_message', 'تم حذف الطلب بنجاح')));
  // Step 6: Search the added employee again
  await requests.searchFor(userName);
  return { requests, userName };
}
