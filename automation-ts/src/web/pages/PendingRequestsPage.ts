import { BasePage } from './base/BasePage';
import { By } from '../by';
import { ListParts } from '../webLists';
import { xpathLiteral } from '../xpathText';
import { testData } from '../../run/testData';

/** طلبات التسجيل (Registration requests, /pending-requests): add, search, edit and delete pending employees */
export class PendingRequestsPage extends BasePage {
  // side menu and list
  private readonly registrationRequestsLink = 'role=link[name="طلبات التسجيل"s]';
  private readonly incompleteTab = 'role=tab[name=/غير مستكمل/]';
  private readonly searchBox = 'role=searchbox[name="بحث"s]';
  private readonly noDataText = By.xpath("//*[normalize-space()='لا يوجد بيانات']");
  private readonly toast = 'css=[role=alert], [role=status], .toast, .toast-message';

  // add / edit employee dialog
  private readonly addEmployeeButton = 'role=button[name="إضافة موظف"s]';
  private readonly firstNameInput = 'role=dialog >> role=textbox[name="الاسم الأول *"s]';
  private readonly secondNameInput = 'role=dialog >> role=textbox[name="الاسم الثاني *"s]';
  private readonly userNameInput = 'role=dialog >> role=textbox[name="اسم المستخدم *"s]';
  private readonly jobNumberInput = 'role=dialog >> role=textbox[name="الرقم الوظيفي *"s]';
  private readonly jobTitleInput = 'role=dialog >> role=textbox[name="المسمى الوظيفي"s]';
  private readonly department: ListParts = {
    field: By.id('v2-DepartementId'), // keeps its id when its text becomes the chosen department
    options: 'css=.v2-select__sheet [role=option]:not(.v2-select__option--pin)', // the pinned "الادارة" is the empty choice
    search: 'css=.v2-select__sheet input.v2-select__search',
  };
  private readonly saveButton = 'role=dialog >> role=button[name="حفظ"s]';

  // delete confirmation
  private readonly confirmDeleteButton = By.xpath("//*[@role='alertdialog' or @role='dialog'][.//button[normalize-space()='الغاء']]//button[normalize-space()='حذف']");

  /** the row that shows this user name */
  private rowOf(userName: string): string {
    return By.xpath(`//*[text()[normalize-space()=${xpathLiteral(userName)}]]/ancestor::*[.//button][1]`);
  }
  private editOf(userName: string): string {
    return `${this.rowOf(userName)} >> role=button[name="تعديل الموظف"s]`;
  }
  private deleteOf(userName: string): string {
    return `${this.rowOf(userName)} >> role=button[name="حذف الطلب"s]`;
  }

  async openFromSideMenu(): Promise<void> {
    await this.open(`${testData.webUrl()}/dashboard`);
    await this.click(this.registrationRequestsLink, 15, 'طلبات التسجيل');
  }

  async openPage(): Promise<void> {
    await this.open(`${testData.webUrl()}/pending-requests`);
  }

  async openAddEmployee(): Promise<void> {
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

  async selectFirstDepartment(department: string): Promise<string> {
    return this.searchAndSelectFirst(this.department, department, 15, 'الادارة');
  }

  async typeJobTitle(jobTitle: string): Promise<void> {
    await this.type(this.jobTitleInput, 10, jobTitle, 'المسمى الوظيفي');
  }

  /** presses حفظ and gives back the toast that shows */
  async save(expectedToast: string): Promise<string> {
    await this.click(this.saveButton, 15, 'حفظ');
    return this.toastAfterAction(this.toast, expectedToast, 15);
  }

  async openIncompleteTab(): Promise<void> {
    await this.click(this.incompleteTab, 15, 'غير مستكمل');
  }

  async search(userName: string): Promise<void> {
    await this.type(this.searchBox, 15, userName, 'بحث');
    await this.pressKey(this.searchBox, 10, 'Enter', 'بحث');
  }

  async openEdit(userName: string): Promise<void> {
    await this.click(this.editOf(userName), 15, 'تعديل الموظف');
  }

  async clearFirstName(): Promise<void> {
    await this.type(this.firstNameInput, 10, '', 'الاسم الأول');
  }

  async clearJobTitle(): Promise<void> {
    await this.type(this.jobTitleInput, 10, '', 'المسمى الوظيفي');
  }

  async typeFirstName(firstName: string): Promise<void> {
    await this.type(this.firstNameInput, 10, firstName, 'الاسم الأول');
  }

  async pressDelete(userName: string): Promise<void> {
    await this.click(this.deleteOf(userName), 15, 'حذف الطلب');
  }

  async confirmDelete(): Promise<void> {
    await this.click(this.confirmDeleteButton, 10, 'حذف');
  }

  /** true when no row shows this user name and the list reads empty */
  async listIsEmptyFor(userName: string): Promise<boolean> {
    const rows = await this.countBecomes(this.rowOf(userName), 0, 15);
    const empty = await this.isShownWithin(this.noDataText, 10);
    return rows === 0 && empty;
  }
}
