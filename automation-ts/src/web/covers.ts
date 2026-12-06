import { Page } from '@playwright/test';
import { within } from './signin/pageChannel';
import { waitFor } from '../core/dynamicWait';
import { READ_MS } from './signin/signInScripts';

/** loading layers of the common UI kits - only while shown */
export const COVERS = [
  '.ngx-spinner-overlay', 'ngx-spinner .overlay', '.loading-overlay', '.loader-overlay', '.page-loader', '.blockUI.blockOverlay',
  '.k-loading-mask', '.ant-spin-spinning', '.el-loading-mask', '.v-overlay--active .v-progress-circular', 'mat-progress-spinner',
  'mat-spinner', '.MuiCircularProgress-root', "[aria-busy='true'].overlay",
].join(', ');

/**
 * The page has settled: its document is loaded and no
 * loading layer covers it - never "no network for 500 ms", which an app that keeps asking its server never reaches
 *. At most `ms`; never fails.
 */
export async function settle(page: Page, ms: number): Promise<void> {
  const until = Date.now() + ms;
  await page.waitForLoadState('load', { timeout: ms }).catch(() => undefined);
  if (Date.now() < until) await waitFor(async () => !(await coveredNow(page)), { maxMs: until - Date.now(), everyMs: 150 });
}

/**
 * a loading layer covers the page now - one that can be seen:, the movements page keeps its
 * .ngx-spinner-overlay in the page at opacity 0 when idle (that counts as gone here; Playwright's
 * isVisible does not look at opacity, so the page looked covered forever)
 */
export async function coveredNow(page: Page): Promise<boolean> {
  return within(page.locator(COVERS).evaluateAll((els) => els.some((el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    for (let e: Element | null = el; e; e = e.parentElement) {
      const st = getComputedStyle(e);
      if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) return false;
    }
    return true;
  })), READ_MS, false); // a page that stops answering is no loading layer to wait for
}
