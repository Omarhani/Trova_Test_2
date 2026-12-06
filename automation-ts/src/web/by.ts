/**
 * Locators written as By.xpath("...") - so the platform's App map reads, matches and
 * updates TS page objects with the same rules (one field per element: `private readonly saveButton = By.xpath("...")`).
 * Each gives a Playwright selector for the web, or a WebdriverIO selector for the phone.
 */
export const By = {
  xpath: (xpath: string): string => `xpath=${xpath}`,
  cssSelector: (css: string): string => `css=${css}`,
  id: (id: string): string => `css=[id="${id}"]`,
};

/** the phone's locators live in src/phone/by.ts; kept here so screens written before still build */
export { AppiumBy } from '../phone/by';
