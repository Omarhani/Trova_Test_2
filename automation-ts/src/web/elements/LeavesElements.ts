// Made by Trova, do not edit. Trova writes this file again from the page elements it found on the live pages.
// Your own page files use these elements; a change you need goes through Trova.
import { By } from "../by";

export class LeavesElements {
  // البحث برقم الطلب field
  static readonly albhthBrqmAltlbField = By.xpath("//*[@placeholder='البحث برقم الطلب']");

  // موافق button
  static readonly mwafqButton = By.xpath("//*[@role='alertdialog']//*[self::button or @role='button'][normalize-space()='موافق' or @aria-label='موافق' or @value='موافق']");
}
