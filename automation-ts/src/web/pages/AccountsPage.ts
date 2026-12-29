import { By } from '../by';
import { attrIs, textIs, xpathLiteral } from '../xpathText';
import { AccountsTexts } from '../texts/AccountsTexts';
import { readSwitchFacts, switchIsOn } from '../switchState';
import { BasePage } from './base/BasePage';

/** Accounts (الحسابات) - /accounts, with an account's settings view (same address) */
export class AccountsPage extends BasePage {
  // --- Locators ---
  private readonly searchInput = By.xpath(`//input[@type='search' and (${attrIs('aria-label', AccountsTexts.search)} or ${attrIs('placeholder', AccountsTexts.search)} or @id=//label[${textIs(AccountsTexts.search)}]/@for)]`);
  private readonly searchButton = By.xpath(`//main//button[${textIs(AccountsTexts.search)} or ${attrIs('aria-label', AccountsTexts.search)}]`);
  private readonly accountsBreadcrumb = By.xpath(`//nav//a[${textIs(AccountsTexts.accountsBreadcrumb)}]`);
  private readonly generalSettingsTab = By.xpath(`//nav//button[${textIs(AccountsTexts.generalSettingsTab)}]`);
  private readonly overtimeRequestSwitch = By.xpath(`//strong[${textIs(AccountsTexts.overtimeRequestSetting)}]/../following-sibling::input[@type='checkbox']`);
  private readonly saveButton = By.xpath(`//button[${textIs(AccountsTexts.save)}]`);
  // the message after saving the account's settings
  private readonly savedMessage = By.xpath(`//*[contains(@class,'toast-message')][contains(normalize-space(),${xpathLiteral(AccountsTexts.savedMessage)})]`);

  /** the account card showing this account code or name */
  private settingsButtonOf(account: string): string {
    return By.xpath(`//article[.//*[normalize-space()=${xpathLiteral(account)}]]//button[${attrIs('aria-label', AccountsTexts.accountSettings)} or ${textIs(AccountsTexts.accountSettings)}]`);
  }

  // --- Page actions ---
  /** clicks the side menu's Accounts link and waits for the list */
  async openFromMenu(accountsLink: string): Promise<void> {
    await this.click(accountsLink, 15, 'Accounts menu link');
    await this.waitShown();
  }

  /** the list is open: its search box shows */
  async waitShown(): Promise<void> {
    if (!(await this.isShownWithin(this.searchInput, 20))) throw new Error('The Accounts page did not open within 20 s');
  }

  /** from an account's settings back to the accounts list (the side menu link does not leave the settings view) */
  async backToList(): Promise<void> {
    if (await this.isShownWithin(this.accountsBreadcrumb, 2)) await this.click(this.accountsBreadcrumb, 10, 'Accounts breadcrumb');
    await this.waitShown();
  }

  async searchAccount(account: string): Promise<void> {
    await this.type(this.searchInput, 10, account, 'Search');
    await this.click(this.searchButton, 10, 'Search button');
    await this.settled(10);
  }

  /** searches the account, opens its settings and their General settings part, and waits for the overtime request switch */
  async openGeneralSettingsOf(account: string): Promise<void> {
    await this.backToList();
    await this.searchAccount(account);
    // the switches show before the account's saved settings arrive: wait for that answer before reading them
    const settingsLoaded = this.page.waitForResponse((r) => r.url().includes('/api/Account/GetAccountByCodeID') && r.ok(), { timeout: 20_000 })
      .catch(() => { throw new Error('The account\'s saved settings did not load within 20 s'); });
    await this.click(this.settingsButtonOf(account), 15, 'Account settings button');
    await settingsLoaded;
    await this.click(this.generalSettingsTab, 15, 'General settings');
    if (!(await this.isShownWithin(this.overtimeRequestSwitch, 20))) {
      throw new Error('The "Enable Employee Overtime Request" setting did not show in General settings within 20 s');
    }
    await this.settled(5);
  }

  /** true when an account's General settings are open (its overtime request switch shows) */
  async generalSettingsShown(): Promise<boolean> {
    return this.isShownWithin(this.overtimeRequestSwitch, 3);
  }

  /** whether "Enable Employee Overtime Request" is on, as the open settings show it */
  async overtimeRequestIsOn(want: boolean): Promise<boolean> {
    void want; // read again by the caller until it is as wanted
    if (!(await this.isShownWithin(this.overtimeRequestSwitch, 20))) {
      throw new Error('The "Enable Employee Overtime Request" switch was not on the screen within 20 s');
    }
    return switchIsOn(await this.at(this.overtimeRequestSwitch).evaluate(readSwitchFacts));
  }

  /** sets "Enable Employee Overtime Request" on or off and saves; gives back the message after Save */
  async saveOvertimeRequest(on: boolean): Promise<string> {
    await this.setSwitch(this.overtimeRequestSwitch, on, 10, 'Enable Employee Overtime Request');
    await this.click(this.saveButton, 10, 'Save button');
    return this.toastAfterAction(this.savedMessage, AccountsTexts.savedMessage, 15);
  }
}
