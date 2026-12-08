import { By } from '../by';
import { attrIs, textIs, xpathLiteral } from '../xpathText';
import { FIRST_DEPARTMENT, PendingRequestsTexts } from '../texts/PendingRequestsTexts';
import { BasePage } from './base/BasePage';

/** the Add / Edit employee drawer */
const DRAWER = "*[self::mat-dialog-container or @role='dialog']";
/** a request's card on the newer screen */
const ROW = "*[self::article or @role='article']";
/** an element's text in lower case, so upper and lower case read as the same */
const LOWER = "translate(normalize-space(),'ABCDEFGHIJKLMNOPQRSTUVWXYZ','abcdefghijklmnopqrstuvwxyz')";

/** the element's text starts with any of the texts (a tab also shows its count) */
function startsWith(texts: readonly string[]): string {
  return texts.map((t) => `starts-with(normalize-space(),${xpathLiteral(t)})`).join(' or ');
}

/** an input known by its placeholder, aria-label or label in any of the texts (a required field adds " *") */
function fieldNamed(texts: readonly string[]): string {
  return texts.map((t) => {
    const text = xpathLiteral(t);
    return `@placeholder=${text} or starts-with(normalize-space(@aria-label),${text}) or @id=//label[starts-with(normalize-space(),${text})]/@for`;
  }).join(' or ');
}

/** What a new employee is saved with on the Add employee drawer */
export interface NewEmployee {
  firstName: string;
  lastName: string;
  userName: string;
  jobNumber: string;
  department: string;
  jobTitle: string;
}

/** Registration Requests (طلبات التسجيل) - /pending-requests, with its Add / Edit employee drawer and delete confirm box */
export class PendingRequestsPage extends BasePage {
  // --- Locators ---
  // the page's title: a heading, or the top bar's title on the newer screen
  private readonly pageHeading = By.xpath(`//*[self::h1 or self::strong][${textIs(PendingRequestsTexts.title)}]`);
  private readonly addEmployeeButton = By.xpath(`//button[${textIs(PendingRequestsTexts.addEmployee)}][not(@role='tab')]`);
  private readonly incompleteTab = By.xpath(`//*[@role='tablist']//*[self::button or @role='tab'][${startsWith(PendingRequestsTexts.incompleteTab)}]`);
  private readonly searchInput = By.xpath(`//input[${attrIs('placeholder', PendingRequestsTexts.search)}]`);
  private readonly drawer = By.xpath(`//${DRAWER}`);
  private readonly firstNameInput = By.xpath(`//${DRAWER}//input[@formcontrolname='FirstName' or ${fieldNamed(PendingRequestsTexts.firstName)}]`);
  private readonly lastNameInput = By.xpath(`//${DRAWER}//input[@formcontrolname='LastName' or ${fieldNamed(PendingRequestsTexts.lastName)}]`);
  private readonly userNameInput = By.xpath(`//${DRAWER}//input[@formcontrolname='UserName' or ${fieldNamed(PendingRequestsTexts.userName)}]`);
  private readonly jobNumberInput = By.xpath(`//${DRAWER}//input[@formcontrolname='JobNumber' or ${fieldNamed(PendingRequestsTexts.jobNumber)}]`);
  private readonly jobTitleInput = By.xpath(`//${DRAWER}//input[@formcontrolname='JobTitle' or ${fieldNamed(PendingRequestsTexts.jobTitle)}]`);
  // a list on the older screen, a button showing the chosen department on the newer one
  private readonly departmentList = By.xpath(`//${DRAWER}//mat-select[@formcontrolname='DepartementId'] | //${DRAWER}//*[self::button or @role='button' or @role='combobox'][${textIs(PendingRequestsTexts.department)}]`);
  // the list's first option may be its own search box - the first real department comes after it
  private readonly firstDepartmentOption = By.xpath("(//*[self::mat-option or @role='option'][not(contains(@class,'contains-mat-select-search'))])[1]");
  private readonly saveButton = By.xpath(`//${DRAWER}//button[${textIs(PendingRequestsTexts.save)}]`);
  private readonly toastMessage = By.cssSelector('#toast-container .toast-message, mat-snack-bar-container, [role="alert"]');
  private readonly confirmMessage = By.xpath("//*[@role='dialog' or @role='alertdialog']//*[@id='swal2-title' or self::h2]");
  // the confirm box's own button (its words differ by screen: موافق / حذف), only inside the box - never a row's or the page's Delete
  private readonly okButton = By.xpath(`(//*[@role='dialog' or @role='alertdialog' or contains(@class,'swal2-popup')][not(self::mat-dialog-container)]//button[${textIs(PendingRequestsTexts.ok)}])[1]`);

  private readonly closeFormButton = By.xpath(`//${DRAWER}//button[i[contains(@class,'ri-close-line')] or ${textIs(PendingRequestsTexts.cancel)}]`);
  // a table row on the older screen, a card per request on the newer one
  private readonly anyRow = By.xpath(`//table//tbody//tr | //${ROW}`);

  /** the option with this name, upper and lower case read as the same */
  private departmentOption(name: string): string {
    return By.xpath(`//*[self::mat-option or @role='option'][${LOWER}=${xpathLiteral(name.trim().toLowerCase())}]`);
  }

  /** the cell under a column header (table) in the row showing this user name, or the row's own text that reads expected (cards) */
  private cellOf(userName: string, header: readonly string[], expected: string): string {
    const column = `count(//table//thead//th[${textIs(header)}]/preceding-sibling::th)+1`;
    const tableCell = `//table//tbody//tr[td[normalize-space()=${xpathLiteral(userName)}]]/*[position()=${column}]`;
    const cardText = `//${ROW}[.//*[normalize-space()=${xpathLiteral(userName)}]]//*[not(*)][${LOWER}=${xpathLiteral(expected.trim().toLowerCase())}]`;
    return By.xpath(`${tableCell} | ${cardText}`);
  }

  /** the row (table) or card showing this user name */
  private rowXpath(userName: string): string {
    const name = xpathLiteral(userName);
    return `//table//tbody//tr[td[normalize-space()=${name}]] | //${ROW}[.//*[normalize-space()=${name}]]`;
  }

  private rowOf(userName: string): string {
    return By.xpath(this.rowXpath(userName));
  }

  private editButtonOf(userName: string): string {
    return By.xpath(this.rowButton(userName, 'edit', PendingRequestsTexts.editEmployee));
  }

  private deleteButtonOf(userName: string): string {
    return By.xpath(this.rowButton(userName, 'delete', PendingRequestsTexts.deleteEmployee));
  }

  /** a row's icon button: its icon name (older screen) or its label (newer screen) */
  private rowButton(userName: string, icon: string, label: readonly string[]): string {
    const button = `//*[self::button or @role='button'][app-icon[@iconname='${icon}'] or ${attrIs('aria-label', label)} or ${attrIs('title', label)}]`;
    return this.rowXpath(userName).split(' | ').map((row) => `${row}${button}`).join(' | ');
  }

  // --- Page actions ---
  /** the page is open: its heading shows */
  async waitShown(): Promise<void> {
    if (!(await this.isShownWithin(this.pageHeading, 20))) {
      throw new Error('The Registration Requests page did not open within 20 s');
    }
  }

  async openAddEmployee(): Promise<void> {
    await this.click(this.addEmployeeButton, 10, 'Add Employee button');
    await this.shown(this.firstNameInput, 10, 'The Add employee form');
  }

  async typeFirstName(firstName: string): Promise<void> {
    await this.type(this.firstNameInput, 10, firstName, 'First name');
  }

  async typeLastName(lastName: string): Promise<void> {
    await this.type(this.lastNameInput, 10, lastName, 'Last name');
  }

  async typeUserName(userName: string): Promise<void> {
    await this.type(this.userNameInput, 10, userName, 'User name');
  }

  async typeJobNumber(jobNumber: string): Promise<void> {
    await this.type(this.jobNumberInput, 10, jobNumber, 'Job number');
  }

  /** picks the department by its name, or the first real one when the data says "first department in the list" */
  async selectDepartment(department: string): Promise<void> {
    await this.click(this.departmentList, 10, 'Department list');
    const option = department.trim().toLowerCase() === FIRST_DEPARTMENT ? this.firstDepartmentOption : this.departmentOption(department);
    await this.click(option, 10, 'Department option');
  }

  async typeJobTitle(jobTitle: string): Promise<void> {
    await this.type(this.jobTitleInput, 10, jobTitle, 'Job title');
  }

  async clickSave(): Promise<void> {
    await this.click(this.saveButton, 10, 'Save button');
  }

  /** the success message after the last click, once it reads expected (the last one seen otherwise) */
  async toastAfterSave(expected: string): Promise<string> {
    return this.toastAfterAction(this.toastMessage, expected, 15);
  }

  /** true once the Add / Edit employee drawer has closed */
  async drawerClosed(): Promise<boolean> {
    return this.isGoneWithin(this.drawer, 15);
  }

  async openIncompleteTab(): Promise<void> {
    await this.click(this.incompleteTab, 10, 'Incomplete tab');
    await this.settled(10);
  }

  /** types the user name and presses Enter - the list filters only after Enter */
  async searchFor(userName: string): Promise<void> {
    await this.type(this.searchInput, 10, userName, 'Search');
    await this.pressKey(this.searchInput, 10, 'Enter', 'Search');
    await this.settled(10);
  }

  /** the rows showing this user name once their count is expected (waits up to 15 s) */
  async rowCountBecomes(userName: string, expected: number): Promise<number> {
    return this.countBecomes(this.rowOf(userName), expected, 15);
  }

  async openEditEmployee(userName: string): Promise<void> {
    await this.click(this.editButtonOf(userName), 10, 'Edit employee button');
    await this.shown(this.firstNameInput, 10, 'The Edit employee form');
  }

  /** the name the list shows for this user name, once it reads expected (the last one seen otherwise) */
  async nameBecomes(userName: string, expected: string): Promise<string> {
    return this.textBecomes(this.cellOf(userName, PendingRequestsTexts.nameColumn, expected), expected, 15);
  }

  async jobNumberBecomes(userName: string, expected: string): Promise<string> {
    return this.textBecomes(this.cellOf(userName, PendingRequestsTexts.jobNumberColumn, expected), expected, 15);
  }

  /** the department the list shows for this user name, once it reads expected in any case (the last one seen otherwise) */
  async departmentBecomes(userName: string, expected: string): Promise<string> {
    const shown = await this.textBecomes(this.cellOf(userName, PendingRequestsTexts.departmentColumn, expected), expected, 15);
    return shown.toLowerCase() === expected.toLowerCase() ? expected : shown;
  }

  /** the open form's first name, once it reads expected (what it holds otherwise) */
  async firstNameInForm(expected: string): Promise<string> {
    return this.valueBecomes(this.firstNameInput, expected, 10);
  }

  async jobTitleInForm(expected: string): Promise<string> {
    return this.valueBecomes(this.jobTitleInput, expected, 10);
  }

  async closeForm(): Promise<void> {
    await this.click(this.closeFormButton, 10, 'Close form button');
    if (!(await this.isGoneWithin(this.drawer, 10))) throw new Error('The employee form did not close within 10 s');
  }

  /** all rows of the list once their count is expected (an empty list shows no table at all) */
  async allRowsBecome(expected: number): Promise<number> {
    return this.countBecomes(this.anyRow, expected, 15);
  }

  async clickDelete(userName: string): Promise<void> {
    await this.click(this.deleteButtonOf(userName), 10, 'Delete button');
  }

  /** the confirm box's question once it shows ("" when none shows within 10 s) */
  async confirmMessageText(): Promise<string> {
    return this.messageOf(this.confirmMessage, 10);
  }

  async clickOk(): Promise<void> {
    await this.click(this.okButton, 10, 'OK button');
    await this.isGoneWithin(this.confirmMessage, 10);
    await this.settled(10);
  }
}
