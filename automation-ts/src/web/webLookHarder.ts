import { Locator, Page } from '@playwright/test';
import { lookHarder } from '../core/lookHarder';
import { settle } from './covers';

/** the longest the page gets to settle before it is read again (as the phone) */
const SETTLE_MS = 3_000;

/** one read of the page: the control is shown, and where every scrolling part of the page stands */
interface PageRead {
  shown: boolean;
  at: string;
}

/** every scrolling part of the page (the page itself too) moved to its end; a list that loads more on scroll loads it */
function scrollAll(): void {
  const all = [document.scrollingElement, ...Array.from(document.querySelectorAll('*'))];
  for (const e of all) {
    if (!e || e.scrollHeight <= e.clientHeight + 1) continue;
    if (e !== document.scrollingElement && !/(auto|scroll)/.test(getComputedStyle(e).overflowY)) continue;
    e.scrollTop = e.scrollHeight;
  }
}

/** where the scrolling parts stand and how long they are: the same twice = the end of the page */
function whereAll(): string {
  return Array.from(document.querySelectorAll('*')).concat(document.scrollingElement ?? [])
    .filter((e) => e.scrollHeight > e.clientHeight + 1).map((e) => `${e.scrollTop}/${e.scrollHeight}`).join(',');
}

/**
 * on the web: a control that did not show in time is looked for as on the phone (core lookHarder) -
 * the page settles (no loading layer), is read once more, then every scrolling part is moved to its end (a list that
 * loads more rows on scroll), at most 10 times. Both languages are in the written locator itself (its words and their
 * other-language twin). True = the control is there now.
 */
export async function foundHarder(page: Page, found: Locator): Promise<boolean> {
  const read = async (): Promise<PageRead> => ({
    shown: await found.isVisible().catch(() => false),
    at: await page.evaluate(whereAll).catch(() => ''),
  });
  const s = await lookHarder<PageRead>({
    settle: () => settle(page, SETTLE_MS),
    look: read,
    scroll: () => page.evaluate(scrollAll).catch(() => undefined),
    has: (r) => r.shown,
    same: (a, b) => a.at === b.at,
  });
  return s !== undefined;
}
