// Made by Trova, do not edit. Trova writes this file again from the page elements it found on the live pages.
// Your own page files use these elements; a change you need goes through Trova.
import { By } from "../by";

export class PendingRequestsElements {
  // Add Employee button
  static readonly addEmployeeButton = By.xpath("//*[self::button or @role='button'][normalize-space()='Add Employee' or @aria-label='Add Employee' or @value='Add Employee']");

  // الادارة button
  static readonly aladaraButton = By.xpath("//*[self::button or @role='button'][normalize-space()='الادارة' or @aria-label='الادارة' or @value='الادارة']");

  // اضافة موظف button
  // Kept this name because your code uses it; its readable name is adafaMwzfButton
  // Not seen lately
  static readonly button = By.xpath("//*[self::button or @role='button'][normalize-space()='اضافة موظف' or @aria-label='اضافة موظف' or @value='اضافة موظف'] | //button[normalize-space()='اضافة موظف']");

  // غير مستكمل 1 button
  // Not seen lately (last seen 2026-11-30)
  // Kept this name because your code uses it; its readable name is ghyrMstkml1Button
  static readonly button13 = By.xpath("//*[self::button or @role='button'][normalize-space()='غير مستكمل 1' or @aria-label='غير مستكمل 1' or @value='غير مستكمل 1']");

  // حفظ button
  // Kept this name because your code uses it; its readable name is hfzButton
  static readonly button2 = By.xpath("//mat-dialog-container//*[self::button or @role='button'][normalize-space()='حفظ' or @aria-label='حفظ' or @value='حفظ']");

  // الرقم الوظيفي * field
  // English or Arabic text
  // Kept this name because your code uses it; its readable name is employeeIdField
  // Not seen lately
  static readonly field = By.xpath("//mat-dialog-container//*[@aria-label='Employee Id' or @id=//label[normalize-space()='Employee Id']/@for] | //mat-dialog-container//*[@aria-label='الرقم الوظيفي' or @id=//label[normalize-space()='الرقم الوظيفي']/@for]");

  // اسم المستخدم * field
  // English or Arabic text
  // Kept this name because your code uses it; its readable name is userNameField
  // Not seen lately
  static readonly field2 = By.xpath("//mat-dialog-container//*[@aria-label='User Name' or @id=//label[normalize-space()='User Name']/@for] | //mat-dialog-container//*[@aria-label='اسم المستخدم' or @id=//label[normalize-space()='اسم المستخدم']/@for]");

  // الاسم الأول * field
  // Kept this name because your code uses it; its readable name is alasmAlawlField
  // Not seen lately
  static readonly field3 = By.xpath("//mat-dialog-container//*[@aria-label='الاسم الأول' or @id=//label[normalize-space()='الاسم الأول']/@for]");

  // الاسم الثاني * field
  // Kept this name because your code uses it; its readable name is alasmAlthanyField
  // Not seen lately
  static readonly field4 = By.xpath("//mat-dialog-container//*[@aria-label='الاسم الثاني' or @id=//label[normalize-space()='الاسم الثاني']/@for]");

  // المسمى الوظيفي field
  // Kept this name because your code uses it; its readable name is almsmaAlwzyfyField
  // Not seen lately
  static readonly field5 = By.xpath("//mat-dialog-container//*[@aria-label='المسمى الوظيفي' or @id=//label[normalize-space()='المسمى الوظيفي']/@for]");

  // بحث field
  // Kept this name because your code uses it; its readable name is bhthField
  // Not seen lately
  static readonly field6 = By.xpath("//*[@placeholder='بحث']");

  // حذف
  static readonly hdhfText = By.xpath("//*[text()[contains(normalize-space(), 'حذف')]]");

  // تعديل الموظف button
  static readonly tadylAlmwzfButton = By.xpath("//*[self::button or @role='button'][normalize-space()='تعديل الموظف' or @aria-label='تعديل الموظف' or @value='تعديل الموظف']");

  // test row
  static readonly testRow = By.xpath("//*[self::option or self::mat-option or @role='option'][normalize-space()='test' or @aria-label='test']");

  // غير مستكمل
  // Kept this name because your code uses it; its readable name is ghyrMstkmlText
  static readonly text20 = By.xpath("//*[text()[contains(normalize-space(), 'غير مستكمل')]]");
}
