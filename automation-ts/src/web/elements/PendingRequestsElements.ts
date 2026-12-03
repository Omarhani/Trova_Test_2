// Made by Trova, do not edit. Trova writes this file again from the page elements it found on the live pages.
// Your own page files use these elements; a change you need goes through Trova.
import { By } from "../by";

export class PendingRequestsElements {
  // Add Employee button
  static readonly addEmployeeButton = By.xpath("//*[self::button or @role='button'][normalize-space()='Add Employee' or @aria-label='Add Employee' or @value='Add Employee']");

  // اضافة موظف button
  // English or Arabic text
  static readonly button = By.xpath("//*[self::button or @role='button'][normalize-space()='اضافة موظف' or @aria-label='اضافة موظف' or @value='اضافة موظف'] | //button[normalize-space()='اضافة موظف']");

  // غير مستكمل 1 button
  // English or Arabic text
  static readonly button13 = By.xpath("//*[self::button or @role='button'][normalize-space()='غير مستكمل 1' or @aria-label='غير مستكمل 1' or @value='غير مستكمل 1']");

  // حفظ button
  // English or Arabic text
  static readonly button2 = By.xpath("//mat-dialog-container//*[self::button or @role='button'][normalize-space()='حفظ' or @aria-label='حفظ' or @value='حفظ']");

  // الرقم الوظيفي * field
  // English or Arabic text
  static readonly field = By.xpath("//mat-dialog-container//*[@aria-label='Employee Id' or @id=//label[normalize-space()='Employee Id']/@for] | //mat-dialog-container//*[@aria-label='الرقم الوظيفي' or @id=//label[normalize-space()='الرقم الوظيفي']/@for]");

  // اسم المستخدم * field
  // English or Arabic text
  static readonly field2 = By.xpath("//mat-dialog-container//*[@aria-label='User Name' or @id=//label[normalize-space()='User Name']/@for] | //mat-dialog-container//*[@aria-label='اسم المستخدم' or @id=//label[normalize-space()='اسم المستخدم']/@for]");

  // الاسم الأول * field
  // English or Arabic text
  static readonly field3 = By.xpath("//mat-dialog-container//*[@aria-label='الاسم الأول' or @id=//label[normalize-space()='الاسم الأول']/@for]");

  // الاسم الثاني * field
  // English or Arabic text
  static readonly field4 = By.xpath("//mat-dialog-container//*[@aria-label='الاسم الثاني' or @id=//label[normalize-space()='الاسم الثاني']/@for]");

  // المسمى الوظيفي field
  // English or Arabic text
  static readonly field5 = By.xpath("//mat-dialog-container//*[@aria-label='المسمى الوظيفي' or @id=//label[normalize-space()='المسمى الوظيفي']/@for]");

  // بحث field
  static readonly field6 = By.xpath("//*[@placeholder='بحث']");

  // غير مستكمل
  static readonly text20 = By.xpath("//*[text()[contains(normalize-space(), 'غير مستكمل')]]");
}
