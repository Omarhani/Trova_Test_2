import { openWithOneRetry } from '../../pageOpen';
import { WebLists } from '../../webLists';

/**
 * Parent of every web page object: the web helpers (waits, clicks, mouse, typing, lists, browser messages, uploads, step
 * log).
 */
export abstract class BasePage extends WebLists {
  /** opens an address of the app; a hung load is stopped and loaded once more */
  protected async open(url: string): Promise<void> {
    this.say('open', url, '');
    await openWithOneRetry(this.page, url);
    this.picture();
  }
}
