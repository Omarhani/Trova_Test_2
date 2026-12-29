// Made by Trova, do not edit. Trova writes this file again from the page elements it found on the live pages.
// Your own page files use these elements; a change you need goes through Trova.
import { By } from "../by";

export class SettingsElements {
  // العمل الإضافي button
  static readonly alamlAlidafyButton = By.xpath("//div[contains(@class,'card-header')][.//span[normalize-space()='العمل الإضافي']]");

  // إعدادات الحضور و الانصراف tab
  static readonly iadadatAlhdwrWAlansrafTab = By.xpath("//*[@role='tab'][normalize-space()='إعدادات الحضور و الانصراف' or @aria-label='إعدادات الحضور و الانصراف']");
}
