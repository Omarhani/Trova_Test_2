import { By } from '../by';
import { testData } from '../../run/testData';
import { attrIs, textIs, xpathLiteral } from '../xpathText';
import { PendingRequestsTexts as T } from '../texts/PendingRequestsTexts';
import { BasePage } from './base/BasePage';

/** the open employee form (add or edit) - never the page's other dialogs */
const FORM = "//*[@role='dialog'][@aria-labelledby='user-control-title' or contains(@class,'user-control')]";

/** a box of the employee form by its label, placeholder or aria-label */
function formField(texts: readonly string[]): string {
  const labels = texts.map((t) => `normalize-space()=${xpathLiteral(t)}`).join(' or ');
  return `(${FORM}//*[self::input or self::textarea or @role='textbox'][${attrIs('aria-label', texts)} or ${attrIs('placeholder', texts)} or @id=//label[${labels}]/@for])[1]`;
}

/** Registration requests (طلبات التسجيل, /pending-requests): add, search, edit and delete pending employees */
export class PendingRequestsPage extends BasePage {
  private readonly sideMenuLink = By.xpath(`(//nav//a[${textIs(T.menuLink)} or @href='/pending-requests'])[1]`);
  private readonly addEmployeeButton = By.xpath(`(//main//button[${textIs(T.addEmployee)}][not(ancestor::*[@role='dialog'])])[1]`);
  private readonly firstNameInput = By.xpath(formField(T.firstName));
  private readonly secondNameInput = By.xpath(formField(T.secondName));
  private readonly userNameInput = By.xpath(formField(T.userName));
  private readonly jobNumberInput = By.xpath(formField(T.jobNumber));
  private readonly jobTitleInput = By.xpath(formField(T.jobTitle));
  private readonly departmentField = By.id('v2-DepartementId');
  private readonly departmentOptions = By.xpath("//*[@role='listbox']//*[@role='option']");
  private readonly departmentSearch = By.xpath("//input[contains(@class,'v2-select__search')]");
  private readonly saveButton = By.xpath(`${FORM}//button[${textIs(T.save)}]`);
  private readonly toastMessage = By.xpath("//*[contains(@class,'toast') or @role='status' or @role='alert']");
  private readonly incompleteTab = By.xpath(`(//*[@role='tab'][contains(normalize-space(), ${xpathLiteral(T.incompleteTab)})])[1]`);
  private readonly searchInput = By.xpath(`(//main//input[not(contains(@class,'v2-select'))][${attrIs('aria-label', T.search)} or ${attrIs('placeholder', T.search)} or @type='search'])[1]`);
  private readonly confirmDeleteButton = By.xpath(`(//*[@role='alertdialog' or @role='alert' or @role='dialog']//button[${textIs(T.confirmDelete)}])[last()]`);
  private readonly noDataText = By.xpath(`//main//*[${textIs(T.noData)}]`);

  /** the row of the list that holds this user name: the smallest part holding both the name and its buttons */
  private rowOf(userName: string): string {
    return `(//main//*[contains(normalize-space(), ${xpathLiteral(userName)})][.//button][not(ancestor-or-self::*[@role='dialog'])])[last()]`;
  }

  private rowButton(userName: string, texts: readonly string[]): string {
    return By.xpath(`${this.rowOf(userName)}//*[self::button or @role='button'][${attrIs('aria-label', texts)} or ${attrIs('title', texts)} or ${textIs(texts)}]`);
  }

  /** Step: open طلبات التسجيل from the side menu, starting at the home page */
  async openFromSideMenu(): Promise<void> {
    await this.open(`${testData.webUrl()}/dashboard`);
    await this.click(this.sideMenuLink, 20, 'طلبات التسجيل');
    await this.shown(this.addEmployeeButton, 20, 'The Registration requests page');
  }

  async pressAddEmployee(): Promise<void> {
    await this.click(this.addEmployeeButton, 15, 'إضافة موظف');
  }

  async typeNames(firstName: string, secondName: string): Promise<void> {
    await this.type(this.firstNameInput, 15, firstName, 'الاسم الأول');
    await this.type(this.secondNameInput, 10, secondName, 'الاسم الثاني');
  }

  async typeUserName(userName: string): Promise<void> {
    await this.type(this.userNameInput, 10, userName, 'اسم المستخدم');
  }

  async typeJobNumber(jobNumber: string): Promise<void> {
    await this.type(this.jobNumberInput, 10, jobNumber, 'الرقم الوظيفي');
  }

  /** search the department list and take its first result; gives back the department chosen */
  async selectFirstDepartment(department: string): Promise<string> {
    return this.searchAndSelectFirst({ field: this.departmentField, options: this.departmentOptions, search: this.departmentSearch }, department, 15, 'الادارة');
  }

  async typeJobTitle(jobTitle: string): Promise<void> {
    await this.type(this.jobTitleInput, 10, jobTitle, 'المسمى الوظيفي');
  }

  /** presses حفظ and gives back the toast expected (else the last one seen) */
  async save(expectedToast: string): Promise<string> {
    await this.click(this.saveButton, 15, 'حفظ');
    return this.toastAfterAction(this.toastMessage, expectedToast, 15);
  }

  async openIncompleteTab(): Promise<void> {
    await this.click(this.incompleteTab, 15, 'غير مستكمل');
  }

  /** types the value in بحث and presses Enter */
  async search(value: string): Promise<void> {
    await this.type(this.searchInput, 15, value, 'بحث');
    await this.pressKey(this.searchInput, 10, 'Enter', 'بحث');
  }

  /** the rows that show this user name once the list answered (0 when none came) */
  async rowsOf(userName: string): Promise<number> {
    return this.rowsShownWithin(By.xpath(this.rowOf(userName)), 15);
  }

  /** the rows of this user name once the list settled on none (the count left otherwise) */
  async rowsBecomeNone(userName: string): Promise<number> {
    return this.countBecomes(By.xpath(this.rowOf(userName)), 0, 15);
  }

  async listShowsNoData(): Promise<boolean> {
    return this.isShownWithin(this.noDataText, 15);
  }

  async pressEdit(userName: string): Promise<void> {
    await this.click(this.rowButton(userName, T.editEmployee), 15, 'تعديل الموظف');
  }

  async replaceFirstName(firstName: string): Promise<void> {
    await this.type(this.firstNameInput, 15, '', 'الاسم الأول');
    await this.type(this.firstNameInput, 10, firstName, 'الاسم الأول');
  }

  async replaceJobTitle(jobTitle: string): Promise<void> {
    await this.type(this.jobTitleInput, 10, '', 'المسمى الوظيفي');
    await this.type(this.jobTitleInput, 10, jobTitle, 'المسمى الوظيفي');
  }

  async pressDelete(userName: string): Promise<void> {
    await this.click(this.rowButton(userName, T.deleteRequest), 15, 'حذف الطلب');
  }

  /** presses حذف in the confirm box and gives back the toast expected (else the last one seen) */
  async confirmDelete(expectedToast: string): Promise<string> {
    await this.click(this.confirmDeleteButton, 10, 'حذف');
    return this.toastAfterAction(this.toastMessage, expectedToast, 15);
  }
}
