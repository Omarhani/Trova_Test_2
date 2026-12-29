import type { SuiteBlock } from './suitePlan';
import { trapBlock } from '../report/trapBlock';
import { blockRole } from './caseGuard';
import { roundParams } from './roundValues';

/** the round of a proof run that starts in a new browser: the suite's parameter names it, and that round's blocks carry the second one */
export const NEW_BROWSER = 'trova.newBrowser';
/** where that new browser listens (set by the run's set-up) */
export const NEW_BROWSER_AT = 'TROVA_NEW_BROWSER_CDP';
/** set from the run's start when one of its rounds starts in a new browser: that browser itself starts later */
export const NEW_BROWSER_COMES = 'TROVA_NEW_BROWSER_COMES';
const NOW = 'trova.newBrowserNow', NEXT = 'trova.newBrowserNext';

export const inNewBrowser = (params: Record<string, string> | undefined): boolean => params?.[NOW] === 'yes';
/** the round before it: the new browser starts now, so its round never waits for it */
export const newBrowserNext = (params: Record<string, string> | undefined): boolean => params?.[NEXT] === 'yes';

const ofRound = (params: Record<string, string>, k: number): Record<string, string> => {
  const own = roundParams(params, k);
  return own[NEW_BROWSER] === String(k) ? { ...own, [NOW]: 'yes' } : own[NEW_BROWSER] === String(k + 1) ? { ...own, [NEXT]: 'yes' } : own;
};

/**
 * A proof run goes through the suite's whole chain once per try - the case that makes a record, the cases that use
 * it, the case that deletes it - then again, so every try starts clean and leaves nothing behind. The sign-in block
 * runs in the first try only (the run keeps its sign-in). Playwright's own repeat would run each block several times
 * before the next one and break the chain. A proof run: each round makes its own values (roundValues).
 * A wrong-on-purpose copy proves its check once: the later tries leave it out when its own case is in the suite.
 */
export function chainTries(blocks: SuiteBlock[], tries: number): SuiteBlock[] {
  const n = Number.isInteger(tries) && tries >= 2 && tries <= 5 ? tries : 1;
  const cases = new Set(blocks.filter((b) => !trapBlock(b.params) && !signInOnly(b) && blockRole('', b.name) === 'case').flatMap((b) => b.tests.map((t) => t.method)));
  const copy = (b: SuiteBlock): boolean => trapBlock(b.params) && b.tests.some((t) => cases.has(t.method.replace(/Trap\d*$/, '')));
  const again = blocks.filter((b) => !signInOnly(b) && !copy(b));
  const out = [...blocks];
  for (let k = 2; k <= n; k++) out.push(...again.map((b) => ({ ...b, params: ofRound(b.params, k) })));
  return out;
}

/** how many tries the run asks for (TROVA_REPEAT, 2-5), else 1 */
export function triesFrom(env: Record<string, string | undefined>): number {
  const n = Number(env.TROVA_REPEAT?.trim());
  return Number.isInteger(n) && n >= 2 && n <= 5 ? n : 1;
}

function signInOnly(block: SuiteBlock): boolean {
  return block.tests.length > 0
    && block.tests.every((t) => /^tests\/api\/signIn\//i.test(t.spec.replace(/\\/g, '/').replace(/^\.?\//, '')));
}
