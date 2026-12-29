// Made by Trova, do not edit. Trova writes this file again from the page elements it found on the live pages.
// Your own page files use these elements; a change you need goes through Trova.
import { By } from "../by";

export class AccountsElements {
  // الهيكل الاداري button
  static readonly alhyklAladaryButton = By.xpath("//*[self::button or @role='button'][normalize-space()='الهيكل الاداري' or @aria-label='الهيكل الاداري' or @value='الهيكل الاداري']");

  // الموظفين link
  static readonly almwzfynLink = By.xpath("//a[normalize-space()='الموظفين' or @aria-label='الموظفين']");

  // بحث button
  static readonly bhthButton = By.xpath("//*[self::button or @role='button'][normalize-space()='بحث' or @aria-label='بحث' or @value='بحث']");

  // بحث field
  static readonly bhthField = By.xpath("//*[self::input or self::textarea or @role='searchbox'][@aria-label='بحث' or @placeholder='بحث' or @id=//label[normalize-space()='بحث']/@for]");

  // بحث
  static readonly bhthText = By.xpath("//*[text()[contains(normalize-space(), 'بحث')]]");

  // checkbox-EnableEmployeeOvertimeRequest button
  static readonly checkboxEnableemployeeovertimerequestButton = By.cssSelector("#checkbox-EnableEmployeeOvertimeRequest");

  // حفظ button
  static readonly hfzButton = By.xpath("//*[self::button or @role='button'][normalize-space()='حفظ' or @aria-label='حفظ' or @value='حفظ']");

  // إعدادات عامة button
  static readonly iadadatAamaButton = By.xpath("//*[self::button or @role='button'][normalize-space()='إعدادات عامة' or @aria-label='إعدادات عامة' or @value='إعدادات عامة']");

  // إعدادات عامة
  static readonly iadadatAamaText = By.xpath("//*[text()[contains(normalize-space(), 'إعدادات عامة')]]");

  // إدارة الحضور button
  static readonly idaraAlhdwrButton = By.xpath("//*[self::button or @role='button'][normalize-space()='إدارة الحضور' or @aria-label='إدارة الحضور' or @value='إدارة الحضور']");

  // إدارة الحسابات button
  static readonly idaraAlhsabatButton = By.xpath("//nav//a[normalize-space()='إدارة الحسابات']");

  // إدارة الحسابات link
  static readonly idaraAlhsabatLink = By.xpath("//a[normalize-space()='إدارة الحسابات' or @aria-label='إدارة الحسابات']");

  // إدارة الحسابات
  static readonly idaraAlhsabatText = By.xpath("//*[text()[contains(normalize-space(), 'إدارة الحسابات')]]");

  // Q6AHEO1LKR
  static readonly q6aheo1lkr = By.xpath("//*[text()[contains(normalize-space(), 'Q6AHEO1LKR')]]");

  // Row of the list
  static readonly rowOfTheList = By.xpath("//*[self::article]");

  // 8EHFZ9POBR
  static readonly text93 = By.xpath("//*[text()[contains(normalize-space(), '8EHFZ9POBR')]]");

  // تفعيل طلبات العمل الإضافي للموظفين
  static readonly tfaylTlbatAlamlAlidafyLlmwzfynText = By.xpath("//*[text()[contains(normalize-space(), 'تفعيل طلبات العمل الإضافي للموظفين')]]");
}
