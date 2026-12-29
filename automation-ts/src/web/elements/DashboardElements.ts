// Made by Trova, do not edit. Trova writes this file again from the page elements it found on the live pages.
// Your own page files use these elements; a change you need goes through Trova.
import { By } from "../by";

export class DashboardElements {
  // الحسابات button
  static readonly alhsabatButton = By.xpath("//a[normalize-space()='الحسابات' or @aria-label='الحسابات']");

  // المغادرات
  // Not seen lately (last seen 2026-12-10)
  static readonly almghadratText = By.xpath("//*[text()[contains(normalize-space(), 'المغادرات')]]");

  // إعدادات الحساب button
  static readonly iadadatAlhsabButton = By.xpath("//*[self::button or @role='button'][normalize-space()='إعدادات الحساب' or @aria-label='إعدادات الحساب' or @value='إعدادات الحساب']");

  // طلبات التسجيل link
  static readonly link = By.xpath("//a[normalize-space()='طلبات التسجيل' or @aria-label='طلبات التسجيل']");

  // Registration Requests link
  // Not seen lately (last seen 2026-12-04)
  static readonly registrationRequestsLink = By.xpath("//a[normalize-space()='Registration Requests' or @aria-label='Registration Requests']");

  // التبديل إلى V1 button
  static readonly v1Button = By.xpath("//*[self::button or @role='button'][normalize-space()='التبديل إلى V1' or @aria-label='التبديل إلى V1' or @value='التبديل إلى V1']");
}
