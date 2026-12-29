// Made by Trova, do not edit. Trova writes this file again from the page elements it found on the live pages.
// Your own page files use these elements; a change you need goes through Trova.
import { AppiumBy } from "../../web/by";

export class GrantPermissionsElements {
  // Don’t allow button
  static readonly donTAllowButton = AppiumBy.xpath("//*[@resource-id='com.android.permissioncontroller:id/permission_deny_button']");

  // Self Services Tab 3 of 4 button
  // Not seen lately (last seen 2026-12-10)
  static readonly selfServicesTab3Of4Button = AppiumBy.accessibilityId("Self Services Tab 3 of 4");

  // While using the app button
  static readonly whileUsingTheAppButton = AppiumBy.xpath("//*[@resource-id='com.android.permissioncontroller:id/permission_allow_foreground_only_button']");
}
