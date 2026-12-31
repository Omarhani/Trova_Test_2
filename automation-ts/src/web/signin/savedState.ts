import { Page } from '@playwright/test';
import { SavedSignIn } from '../../signin/savedSignIn';
import { NEW_BROWSER_COMES } from '../../run/chainTries';
import { Json } from '../../run/runDataFile';
import { putState } from './browserPut';
import { IDB_READ } from './indexedDbRules';
import { readWith, within } from './pageChannel';

/**
 * The browser's whole sign-in now, by Playwright's own storageState (every cookie with its end time and flags, every
 * origin's local storage) plus the app's session storage, which storageState leaves out, and - when a round of this
 * run starts in a new browser - the app's own databases, where some apps keep the sign-in. Never printed.
 */
export async function captureSaved(page: Page, web: string): Promise<Omit<SavedSignIn, 'madeAt' | 'fresh'>> {
  const storage = await page.context().storageState();
  const sessionStorage = await page.evaluate(() => ({ ...window.sessionStorage }))
    .catch(() => ({})) as Record<string, string>;
  const read = process.env[NEW_BROWSER_COMES] ? await within(readWith(page, IDB_READ), 10_000, []) : [];
  const indexedDB = Array.isArray(read) ? read as Json[] : [];
  return { origin: new URL(web).origin, storage, sessionStorage, ...(indexedDB.length ? { indexedDB } : {}) };
}

/**
 * The saved sign-in put into the run's one tab (it is shared by the blocks through the run's one Chrome, so a new
 * context with storageState is not an option): local and session storage and the app's databases before its first page, then every
 * saved cookie as storageState keeps it. No sign-in call.
 */
export async function putSaved(page: Page, saved: SavedSignIn): Promise<void> {
  const local = saved.storage.origins.find((o) => o.origin === saved.origin)?.localStorage ?? [];
  await putState(page, { localStorage: Object.fromEntries(local.map((x) => [x.name, x.value])),
    sessionStorage: saved.sessionStorage, cookies: {}, indexedDB: saved.indexedDB }, saved.origin);
  if (saved.storage.cookies.length) await page.context().addCookies(saved.storage.cookies);
}
