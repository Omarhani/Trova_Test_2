import { By } from '../by';
import { textIs } from '../xpathText';
import { PendingRequestsTexts } from '../texts/PendingRequestsTexts';
import { BasePage } from './base/BasePage';
import { PendingRequestsPage } from './PendingRequestsPage';
import { AccountsTexts } from '../texts/AccountsTexts';
import { AccountsPage } from './AccountsPage';

/** The side menu shown on every page of the portal */
export class SideMenu extends BasePage {
  // --- Locators ---
  private readonly registrationRequestsLink = By.xpath(`//a[${textIs(PendingRequestsTexts.menuLink)} or @aria-label='طلبات التسجيل']`);
  private readonly accountSettingsMenu = By.xpath(`//nav//button[${textIs(AccountsTexts.accountSettingsMenu)}]`);
  private readonly accountsLink = By.xpath("//nav//a[@href='/accounts']");

  /** opens Registration Requests and waits for its heading */
  async openRegistrationRequests(): Promise<PendingRequestsPage> {
    await this.click(this.registrationRequestsLink, 15, 'Registration Requests menu link');
    const page = new PendingRequestsPage(this.page);
    await page.waitShown();
    return page;
  }

  /** opens Accounts under the Account settings group (unfolded first when its link is hidden) and waits for its list */
  async openAccounts(): Promise<AccountsPage> {
    if (!(await this.isShownWithin(this.accountsLink, 2))) await this.click(this.accountSettingsMenu, 15, 'Account settings menu');
    const accounts = new AccountsPage(this.page);
    await accounts.openFromMenu(this.accountsLink);
    return accounts;
  }
}
