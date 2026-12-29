import type { KeptPhone } from './keptPhone';
import { namesSide, sideLogin } from '../run/sideLogin';

/** what decides whether a phone block keeps the app's data (its sign-in) or starts with a clean app */
export interface KeepAppFacts {
  /** no session kept from an earlier phone block of this run (the run's first, or the one before failed) */
  firstPhoneBlock: boolean;
  /** the phone block before this one passed */
  lastPassed: boolean;
  /** the block's own keepAppData ("true" / "false"); undefined = not said */
  param?: string;
  /** another user than the block before, none (a sign-up / first-run case), or a later test of the same block */
  needsClean: boolean;
}

/**
 * The block's own keepAppData wins; else a clean app for the run's first phone block, after a failure (nothing from a
 * failed test or sign-in is carried on) or for another user; else the app keeps its data - the run's one sign-in.
 */
export function phoneKeepsApp(f: KeepAppFacts): boolean {
  const said = f.param?.trim().toLowerCase(); // an unfilled "${...}" is not said
  if (said === 'true') return true;
  if (said === 'false') return false;
  if (f.needsClean || f.firstPhoneBlock || !f.lastPassed) return false;
  return true;
}

/** another user (or none) than the one the kept session was signed in as - the phone app holds one user */
export function otherUser(login: string, keptLogin: string | undefined): boolean {
  const now = login.trim().toLowerCase();
  return !now || now !== (keptLogin ?? '').trim().toLowerCase();
}

/**
 * a phone test's choice from its block's parameters, the run's kept session, the block's own login and the block's name:
 * only the first test of a later block may keep the app - every later test of the same block starts clean, as before.
 * A block that names the phone's person (phoneSignedInAs) keeps that person from test to test and never keeps another one.
 */
export function keepForBlock(params: Record<string, string>, kept: KeptPhone | undefined, login: string, block: string): boolean {
  const named = namesSide('phone', params);
  if (named && otherUser(login, kept?.login)) return false; // whatever keepAppData says
  return phoneKeepsApp({
    firstPhoneBlock: !kept || kept.fresh === true,
    lastPassed: kept !== undefined, // a failed test ends and forgets its session (afterBlock)
    param: params.keepAppData,
    needsClean: otherUser(login, kept?.login) || (kept?.block === block && !named),
  });
}

/** the phone's own person, else the block's own signedInAs - never the run's login: a block that names no user is a sign-up / first-run case */
export function ownLogin(params: Record<string, string>): string {
  const own = sideLogin('phone', params) || (params.signedInAs?.trim() ?? '');
  return own.startsWith('${') ? '' : own;
}

export type TestOutcome = 'passed' | 'skipped' | 'failed';

/** a passed test that never signed the phone's named person in leaves an app with nobody known: the next one starts clean */
export function endFor(outcome: TestOutcome, params: Record<string, string>, held: string): TestOutcome {
  return outcome === 'passed' && namesSide('phone', params) && !held ? 'skipped' : outcome;
}

/** a test that skipped itself is no passed sign-in: its app is not kept signed in for the next block */
export function testOutcome(status: string | undefined, expected: string): TestOutcome {
  if (status === 'skipped') return 'skipped';
  return status === expected ? 'passed' : 'failed';
}
