// Made by Trova, do not edit. Trova writes this file again from the page elements it found on the live pages.
// Your own page files use these elements; a change you need goes through Trova.
import { AppiumBy } from "../../web/by";

export class MainElements {
  // Account code text field
  static readonly accountCodeTextField = AppiumBy.xpath("//*[@resource-id='account_code_text_field']");

  // Leave button
  static readonly leaveButton = AppiumBy.accessibilityId("Leave");

  // Self Services Tab 3 of 4 button
  static readonly selfServicesTab3Of4Button = AppiumBy.accessibilityId("Self Services Tab 3 of 4");
}
