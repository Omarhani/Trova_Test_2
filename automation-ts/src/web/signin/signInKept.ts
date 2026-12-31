import { Page } from '@playwright/test';
import { readStores } from './browserPut';
import { within } from './pageChannel';
import { READ_MS } from './signInScripts';

/** what the browser keeps for the app now, by place and name; only compared in memory, never printed */
export type Kept = Map<string, string>;

/** names of visitor counters, monitoring and robot checks - they change on any page, signed in or not */
const NOT_A_SIGN_IN = /^(_(ga|gi|gat|gc|fb|hj|cl|lr|dd|pk|GRECAPTCHA)|amplitude|mp_|intercom|ajs_|optimizely|rc::|NID$)/i;

/** the page's local and session storage and the cookies its own address gets */
export async function readKept(page: Page): Promise<Kept> {
  const [stores, cookies] = await Promise.all([readStores(page), within(page.context().cookies(page.url()), READ_MS, [])]);
  return keptOf(stores.local, stores.session, cookies);
}

/** local, session storage and cookies by place and name, without visitor counters */
export function keptOf(local: Record<string, string>, session: Record<string, string>, cookies: { name: string; value: string }[]): Kept {
  const kept: Kept = new Map();
  for (const [k, v] of Object.entries(local)) kept.set(`local ${k}`, v);
  for (const [k, v] of Object.entries(session)) kept.set(`session ${k}`, v);
  for (const c of cookies) kept.set(`cookie ${c.name}`, c.value);
  for (const name of [...kept.keys()]) if (NOT_A_SIGN_IN.test(name.slice(name.indexOf(' ') + 1))) kept.delete(name);
  return kept;
}

/** the sign-in left something a later case can be opened with: a value that is new or changed since */
export function keptMore(before: Kept, now: Kept): boolean {
  return [...now].some(([name, value]) => value !== '' && before.get(name) !== value);
}
