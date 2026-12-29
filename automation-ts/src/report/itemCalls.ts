import { test } from '@playwright/test';

/** "Before 2 - TC-28 - Create a record" / "After 1 - TC-28 - Delete the record": a case's Before / After item block */
const ITEM_BLOCK = /^(Before|After) \d+ - .+? - .+$/;
/** the run's one sign-in block ("Log in programmatically", "Log in through the screen"), as the report reads its title */
const SIGN_IN_BLOCK = /^log in (programmatically|through the screen)$/i;
/** a path part that may be a value: a digit, a percent sign, an "@", an "=", or a long text */
const VALUE = /[0-9%@=:;,]|^.{25,}$/;

/** the block (Playwright project) running now; '' outside a test */
export function blockNow(): string {
  try {
    return test.info().project.name ?? '';
  } catch {
    return '';
  }
}

export function itemBlock(block: string | undefined): boolean {
  return ITEM_BLOCK.test((block ?? '').trim());
}

/** the run's one sign-in block - its calls are every Sign in item's own steps, once per run */
export function signInBlock(block: string | undefined): boolean {
  const title = (block ?? '').replace(/\s*\((api|ui|web|mobile|phone)\)/gi, '').replace(/[\s\-–]+$/, '').replace(/\s{2,}/g, ' ').trim();
  return SIGN_IN_BLOCK.test(title);
}

/** the call's path with no address and no query, every part that may be a value as {id} */
export function callPath(url: string): string {
  let path = url.replace(/[?#].*$/, '');
  try {
    path = new URL(path).pathname;
  } catch {
    // already a path
  }
  const parts = path.split('/').filter(Boolean).map((p) => (VALUE.test(p) ? '{id}' : p));
  return `/${parts.join('/')}`;
}

/**
 * what the report keeps of a Before / After call as its item's own step - method, path pattern, answer code (0 = no
 * answer) and time. Never an address, a query, a body, a header or a value.
 */
export function itemCallEvent(method: string, url: string, status: number, ms: number): Record<string, unknown> {
  return { m: method.toUpperCase(), p: callPath(url), s: status, ms };
}
