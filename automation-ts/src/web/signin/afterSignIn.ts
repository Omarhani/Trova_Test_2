import { Page, Request, Response } from '@playwright/test';
import { refusedPage } from '../pageFacts';
import { Kept, readKept } from './signInKept';
import { keptAsItLeft, noteLeaving } from './signInLeftShot';
import { appCall, cutByBrowser } from './signInHolds';
import { pathOf } from './signInPage';

/** what the page did since it left its sign-in page */
export interface AfterSignIn {
  /** the statuses of the app's own calls made at the address the page shows now, in order (0 = no answer) */
  statuses: () => number[];
  /** a call made since the sign-in page was refused (401 / 403), at any address */
  refused: () => boolean;
  /** settles at the next refused call, or the next time the page is on its sign-in page, from now */
  ended: () => Promise<void>;
  /** what the browser kept as the sign-in page sent its last call; undefined = not read */
  before: () => Promise<Kept | undefined>;
  /** what the browser kept as the page left its sign-in page - a value written later (a theme) is no sign-in; undefined = not read */
  landed: () => Promise<Kept | undefined>;
  stop: () => void;
}

/**
 * Watches, from now, the app's own calls started after the page left its sign-in page: a call of the sign-in page itself
 * (its set-up, the code check) says nothing about who is signed in.
 */
export function watchAfterSignIn(page: Page): AfterSignIn {
  let onSignIn = false, left = false, refused = false;
  let statuses: number[] = [];
  let at = '', signInUrl = '';
  let before: Promise<Kept | undefined> = Promise.resolve(undefined), landed = before;
  const startedAt = new WeakMap<Request, string>();
  let end = (): void => undefined;
  const look = (): void => {
    const path = pathOf(page.url());
    if (path !== at) { at = path; statuses = []; }
    if (refusedPage(page.url())) {
      onSignIn = true;
      left = false;
      signInUrl = page.url();
      end();
    } else if (onSignIn && !left) { left = true; const from = signInUrl, to = page.url(); landed = noted.then(() => keptAsItLeft(page, from, to)).catch(() => undefined); } // KAN-252: noted by the page as it left
  };
  const started = (r: Request): void => {
    look();
    if (!appCall(r)) return;
    if (left) startedAt.set(r, at);
    else if (onSignIn && r.method() !== 'GET') before = readKept(page).catch(() => undefined); // sent, not answered yet
  };
  const done = (r: Request, status: number): void => {
    look();
    const from = startedAt.get(r);
    if (from === undefined) return;
    if (status === 401 || status === 403) { refused = true; end(); }
    if (from === at) statuses.push(status);
  };
  const answered = (a: Response): void => done(a.request(), a.status());
  const failed = (r: Request): void => { if (!cutByBrowser(r)) done(r, 0); else look(); };
  const noted = noteLeaving(page);
  page.on('framenavigated', look);
  page.on('request', started);
  page.on('response', answered);
  page.on('requestfailed', failed);
  return {
    statuses: () => { look(); return [...statuses]; },
    refused: () => refused,
    ended: () => new Promise<void>((ok) => { end = ok; }),
    before: () => before,
    landed: () => landed,
    stop: () => {
      page.off('framenavigated', look);
      page.off('request', started);
      page.off('response', answered);
      page.off('requestfailed', failed);
    },
  };
}
