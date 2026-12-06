import { Page } from '@playwright/test';
import { settle } from '../covers';
import { AfterSignIn } from './afterSignIn';
import { proofVerdict } from './appProof';
import { HOLD, watchHold } from './signInHolds';
import { keptMore } from './signInKept';
import { codeAsked, pickBox } from './signInPage';
import { refusedPage } from '../pageFacts';
import { waitFor } from '../../core/dynamicWait';
import { onPage, SHELL } from './signInScripts';

/**
 * KAN-171: a sign-in made on the screen already shows the app signed in - opening the app a second time only to prove it
 * cost a whole second load. Proved in place by the same rules; anything unclear before the watch
 * opens the app as before. A refused call or the sign-in page seen while it is watched is that reason at once.
 */
export async function provedInPlace(page: Page, web: string, after: AfterSignIn, reopen: () => Promise<string | null>): Promise<string | null> {
  // the check starts as the app leaves its sign-in page - its home calls and menu come after; judged once it landed
  if (after.refused() || refusedPage(page.url()) || await offTrack(page, web)) return reopen();
  const why = await watched(page, web, after);
  if (why === UNCLEAR) return reopen();
  if (why) return why;
  await firstAnswer(after, FIRST_MS);
  return !after.refused() && verdict(page, after, true) === null && await signedInHere(page, web, after) ? null : reopen();
}

/** as long as the app's own open waits for its first answer */
const FIRST_MS = 10_000;

/** until a call of the page shown now has answered (or one was refused), at most ms */
async function firstAnswer(after: AfterSignIn, ms: number): Promise<void> {
  await waitFor(() => after.statuses().length > 0 || after.refused(), { maxMs: ms, everyMs: HOLD.lookMs });
}

function verdict(page: Page, after: AfterSignIn, held: boolean): string | null {
  return proofVerdict({ url: page.url(), held, statuses: after.statuses() });
}

const UNCLEAR = Symbol('unclear');

/** as long as the app's own open waits for its loading layer */
const SETTLE_MS = 15_000;

/** the app's own address, its menu shown, no code asked, and the sign-in kept something for the later cases */
async function signedInHere(page: Page, web: string, after: AfterSignIn): Promise<boolean> {
  if (await offTrack(page, web)) return false;
  if (!(await onPage<string | null>(page, SHELL))) return false;
  const [before, landed] = await Promise.all([after.before(), after.landed()]);
  return !!before && !!landed && keptMore(before, landed); // kept as it left the sign-in page, not written later
}

/** another host, or a page that asks for a code or how to send it */
async function offTrack(page: Page, web: string): Promise<boolean> {
  return new URL(page.url()).origin !== new URL(web).origin || (await codeAsked(page)) || !!(await pickBox(page, 'otp'));
}

/** settles UNCLEAR as soon as the page goes off track while watched (an app that keeps calling never goes quiet) */
async function wentOff(page: Page, web: string, watching: { on: boolean }): Promise<typeof UNCLEAR | false> {
  const seen = await waitFor(async () => (watching.on ? (await offTrack(page, web)) && UNCLEAR : 'ended'),
    { maxMs: SETTLE_MS + HOLD.maxMs, everyMs: HOLD.lookMs });
  return seen === UNCLEAR ? UNCLEAR : false;
}

/** as the app's own open is watched: the loading layer gone, then the page holds; null = it held, else why not */
async function watched(page: Page, web: string, after: AfterSignIn): Promise<string | null | typeof UNCLEAR> {
  const hold = watchHold(page, HOLD);
  const watching = { on: true };
  try {
    const held = settle(page, SETTLE_MS).then(() => hold.holds());
    held.catch(() => undefined); // the race may end first
    const off = wentOff(page, web, watching).then((u) => u || new Promise<never>(() => undefined));
    const ok = await Promise.race([held, after.ended().then(() => false), off]);
    if (ok === UNCLEAR) return UNCLEAR;
    if (ok) return null;
    return after.refused() ? proofVerdict({ url: page.url(), held: true, statuses: [401] }) : proofVerdict({ url: page.url(), held: false, statuses: [] });
  } finally {
    watching.on = false;
    hold.stop();
  }
}
