/** the phone's locators (WebdriverIO takes an XPath as it is) - one field per element, as By is for the web */
export const AppiumBy = {
  xpath: (xpath: string): string => xpath,
  accessibilityId: (id: string): string => `~${id}`,
  /** a resource id, the same in every language - as it is read from the phone screen ("com.app:id/save" or "save") */
  id: (id: string): string => `//*[@resource-id=${id.includes("'") ? `"${id}"` : `'${id}'`}]`,
};
