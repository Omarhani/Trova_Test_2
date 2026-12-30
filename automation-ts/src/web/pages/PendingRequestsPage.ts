import { testData } from '../../run/testData';
import { By } from '../by';
import { ListParts } from '../webLists';
import { xpathLiteral } from '../xpathText';
import { BasePage } from './base/BasePage';

/**
 * طلبات التسجيل (Registration requests, /pending-requests): the pending employees, the add / edit form and the delete
 * of a request.
 */
export class PendingRequestsPage extends BasePage {
  // --- side menu and list ---
  private readonly registrationRequestsLink = By.xpath("(//a[normalize-space()='طلبات التسجيل' or @aria-label='طلبات التسجيل'])[1]");
  private readonly addEmployeeButton = By.xpath("//main//button[normalize-space()='إضافة موظف' or normalize-space()='اضافة موظف' or @aria-label='إضافة موظف']");
  private readonly incompleteTab = By.xpath("//*[@role='tab'][contains(normalize-space(), 'غير مستكمل')]");
  private readonly searchInput = By.xpath("(//main//*[self::input or @role='searchbox'][@aria-label='بحث' or @placeholder='بحث' or contains(@class,'ui-search')][not(ancestor::*[@role='dialog'])])[1]");
  private readonly noDataText = By.xpath("//main//*[normalize-space()='لا يوجد بيانات']");
  private readonly toast = By.xpath("//*[contains(@class,'toast') or @role='alert' or @role='status']");

  // --- the employee form (add and edit) ---
  private readonly firstNameInput = By.xpath("//*[@role='dialog']//input[@id='v2-FirstName' or @placeholder='الاسم الأول' or @placeholder='الاسم الأول *']");
  private readonly secondNameInput = By.xpath("//*[@role='dialog']//input[@id='v2-LastName' or @placeholder='الاسم الثاني' or @placeholder='الاسم الثاني *']");
  private readonly userNameInput = By.xpath("//*[@role='dialog']//input[@id='v2-UserName' or @placeholder='اسم المستخدم' or @placeholder='اسم المستخدم *']");
  private readonly jobNumberInput = By.xpath("//*[@role='dialog']//input[@id='v2-JobNumber' or @placeholder='الرقم الوظيفي' or @placeholder='الرقم الوظيفي *']");
  private readonly jobTitleInput = By.xpath("//*[@role='dialog']//input[@id='v2-JobTitle' or @placeholder='المسمى الوظيفي']");
  private readonly departmentList: ListParts = {
    field: By.xpath("//*[@role='dialog']//button[@id='v2-DepartementId']"),
    options: By.xpath("//*[@role='listbox']//button[@role='option'][not(contains(@class,'--pin'))]"),
    search: By.xpath("//input[@id='v2-DepartementId-search']"),
  };
  private readonly saveButton = By.xpath("//*[@role='dialog']//button[normalize-space()='حفظ' or @aria-label='حفظ']");

  // --- the delete confirm box ---
  private readonly confirmDeleteButton = By.xpath("//*[@role='alertdialog' or @role='alert' or @role='dialog']//button[normalize-space()='حذف' or @aria-label='حذف']");

  /** a text in the list that names the request (its user name), the search box left out */
  private requestText(userName: string): string {
    return By.xpath(`//main//*[not(self::input)][not(*)][normalize-space()=${xpathLiteral(userName)}]`);
  }

  /** a button of the request's own row: the nearest block around its user name that holds that button */
  private rowButton(userName: string, labels: string[]): string {
    const button = `button[${labels.map((l) => `@aria-label=${xpathLiteral(l)} or @title=${xpathLiteral(l)} or normalize-space()=${xpathLiteral(l)}`).join(' or ')}]`;
    return By.xpath(`(//main//*[not(self::input)][normalize-space()=${xpathLiteral(userName)}]/ancestor::*[.//${button}][1]//${button})[1]`);
  }

  /** opens the app's home and then طلبات التسجيل from the side menu */
  async openFromSideMenu(): Promise<void> {
    await this.open(`${testData.webUrl()}/dashboard`);
    await this.click(this.registrationRequestsLink, 15, 'طلبات التسجيل');
    await this.isShownWithin(this.addEmployeeButton, 15);
  }

  async pressAddEmployee(): Promise<void> {
    await this.click(this.addEmployeeButton, 15, 'إضافة موظف');
  }

  async typeNames(firstName: string, secondName: string): Promise<void> {
    await this.type(this.firstNameInput, 10, firstName, 'الاسم الأول');
    await this.type(this.secondNameInput, 10, secondName, 'الاسم الثاني');
  }

  async typeUserName(userName: string): Promise<void> {
    await this.type(this.userNameInput, 10, userName, 'اسم المستخدم');
  }

  async typeJobNumber(jobNumber: string): Promise<void> {
    await this.type(this.jobNumberInput, 10, jobNumber, 'الرقم الوظيفي');
  }

  /** searches the department and selects the first result; gives back the department chosen */
  async selectFirstDepartment(department: string): Promise<string> {
    return this.searchAndSelectFirst(this.departmentList, department, 10, 'الادارة');
  }

  async typeJobTitle(jobTitle: string): Promise<void> {
    await this.type(this.jobTitleInput, 10, jobTitle, 'المسمى الوظيفي');
  }

  /** presses حفظ and gives back the toast the app shows */
  async save(expectedMessage: string): Promise<string> {
    await this.click(this.saveButton, 10, 'حفظ');
    return this.toastAfterAction(this.toast, expectedMessage, 15);
  }

  async openIncompleteTab(): Promise<void> {
    await this.click(this.incompleteTab, 15, 'غير مستكمل');
  }

  async typeSearch(userName: string): Promise<void> {
    await this.type(this.searchInput, 15, userName, 'بحث');
  }

  /** presses Enter in the search box and waits for the request to show in the list */
  async pressEnterInSearch(userName: string): Promise<void> {
    await this.pressKey(this.searchInput, 10, 'Enter', 'بحث');
    await this.rowsShownWithin(this.requestText(userName), 15);
  }

  /** searches a user name (typed, then Enter) and waits for the list to answer */
  async searchFor(userName: string): Promise<void> {
    await this.typeSearch(userName);
    await this.pressKey(this.searchInput, 10, 'Enter', 'بحث');
  }

  async pressEditOf(userName: string): Promise<void> {
    await this.click(this.rowButton(userName, ['تعديل الموظف', 'تعديل']), 15, 'تعديل الموظف');
  }

  async clearFirstName(): Promise<void> {
    await this.type(this.firstNameInput, 10, '', 'الاسم الأول');
  }

  async typeFirstName(firstName: string): Promise<void> {
    await this.type(this.firstNameInput, 10, firstName, 'الاسم الأول');
  }

  async clearJobTitle(): Promise<void> {
    await this.type(this.jobTitleInput, 10, '', 'المسمى الوظيفي');
  }

  async pressDeleteOf(userName: string): Promise<void> {
    await this.click(this.rowButton(userName, ['حذف الطلب', 'حذف']), 15, 'حذف الطلب');
  }

  /** confirms the delete and gives back the toast the app shows */
  async confirmDelete(expectedMessage: string): Promise<string> {
    await this.click(this.confirmDeleteButton, 10, 'حذف');
    return this.toastAfterAction(this.toast, expectedMessage, 15);
  }

  /** how many times the request shows in the list, once it shows expected (waits up to 15 s) */
  async requestCount(userName: string, expected: number): Promise<number> {
    return this.countBecomes(this.requestText(userName), expected, 15);
  }

  /** the list says it has no data */
  async showsNoData(): Promise<boolean> {
    return this.isShownWithin(this.noDataText, 15);
  }
}
