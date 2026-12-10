// Made by Trova, do not edit. Trova writes this file again from the page elements it found on the live pages.
// Your own page files use these elements; a change you need goes through Trova.
import { By } from "../by";

export class DashboardElements {
  // المغادرات
  static readonly almghadratText = By.xpath("//*[text()[contains(normalize-space(), 'المغادرات')]]");

  // طلبات التسجيل link
  static readonly link = By.xpath("//a[normalize-space()='طلبات التسجيل' or @aria-label='طلبات التسجيل']");

  // Registration Requests link
  static readonly registrationRequestsLink = By.xpath("//a[normalize-space()='Registration Requests' or @aria-label='Registration Requests']");
}
