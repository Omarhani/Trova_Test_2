// Made by Trova, do not edit. Trova writes this file again from the page elements it found on the live pages.
// Your own page files use these elements; a change you need goes through Trova.
import { AppiumBy } from "../../web/by";

export class MainElements {
  // Account button
  // Not seen lately (last seen 2026-12-15)
  static readonly accountButton = AppiumBy.accessibilityId("Account");

  // Account code next button
  // Not seen lately (last seen 2026-12-09)
  static readonly accountCodeNextButton = AppiumBy.xpath("//*[@resource-id='account_code_next_button']");

  // Account code text field
  // Not seen lately (last seen 2026-12-15)
  static readonly accountCodeTextField = AppiumBy.xpath("//*[@resource-id='account_code_text_field']");

  // 10, Thursday, December 10, 2026, Today button
  // Not seen lately (last seen 2026-12-10)
  static readonly button55 = AppiumBy.accessibilityId("10, Thursday, December 10, 2026, Today");

  // 11, Friday, December 11, 2026, Today button
  // Not seen lately (last seen 2026-12-11)
  static readonly button62 = AppiumBy.accessibilityId("11, Friday, December 11, 2026, Today");

  // 12, Saturday, December 12, 2026, Today button
  // Not seen lately (last seen 2026-12-12)
  static readonly button63 = AppiumBy.accessibilityId("12, Saturday, December 12, 2026, Today");

  // 13, Sunday, December 13, 2026, Today button
  // Not seen lately (last seen 2026-12-13)
  static readonly button64 = AppiumBy.accessibilityId("13, Sunday, December 13, 2026, Today");

  // 14, Monday, December 14, 2026, Today button
  // Not seen lately (last seen 2026-12-14)
  static readonly button70 = AppiumBy.accessibilityId("14, Monday, December 14, 2026, Today");

  // Calendar Tab 2 of 4 button
  static readonly calendarTab2Of4Button = AppiumBy.accessibilityId("Calendar Tab 2 of 4");

  // Confirm button
  static readonly confirmButton = AppiumBy.accessibilityId("Confirm");

  // Delete button
  static readonly deleteButton = AppiumBy.accessibilityId("Delete");

  // From Date
  // Not seen lately (last seen 2026-12-13)
  static readonly fromDate = AppiumBy.accessibilityId("From Date");

  // Home Tab 1 of 4 button
  static readonly homeTab1Of4Button = AppiumBy.accessibilityId("Home Tab 1 of 4");

  // justification button
  static readonly justificationButton = AppiumBy.accessibilityId("justification");

  // Leave type fab button
  static readonly leaveTypeFabButton = AppiumBy.xpath("//*[@resource-id='leave_type_fab_button']");

  // Login button
  // Not seen lately (last seen 2026-12-09)
  static readonly loginButton = AppiumBy.xpath("//*[@resource-id='login_button']");

  // New leave from date field
  static readonly newLeaveFromDateField = AppiumBy.xpath("//*[@resource-id='new_leave_from_date']");

  // New leave note field
  static readonly newLeaveNoteField = AppiumBy.xpath("//*[@resource-id='new_leave_note']");

  // New leave send button
  static readonly newLeaveSendButton = AppiumBy.xpath("//*[@resource-id='new_leave_send_button']");

  // New leave to date field
  static readonly newLeaveToDateField = AppiumBy.xpath("//*[@resource-id='new_leave_to_date']");

  // Next button
  // Not seen lately (last seen 2026-12-15)
  static readonly nextButton = AppiumBy.accessibilityId("Next");

  // Password text field
  static readonly passwordTextField = AppiumBy.xpath("//*[@resource-id='password_text_field']");

  // Self Services Tab 3 of 4 button
  static readonly selfServicesTab3Of4Button = AppiumBy.accessibilityId("Self Services Tab 3 of 4");

  // Send button
  static readonly sendButton = AppiumBy.accessibilityId("Send");

  // server checkbox
  // Not seen lately (last seen 2026-12-05)
  static readonly serverCheckbox = (option: string) => AppiumBy.xpath(`//*[@resource-id='server_checkbox_${option}']`);

  // Username text field
  static readonly usernameTextField = AppiumBy.xpath("//*[@resource-id='username_text_field']");
}
