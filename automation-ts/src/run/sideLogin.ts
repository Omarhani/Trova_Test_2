import { test } from '@playwright/test';
import { SignInProblem } from '../report/failureKind';
import type { BlockMeta } from './blockParams';
import { runLogin } from './credentials';

/** the two sides of one test, each with its own person: <parameter name="phoneSignedInAs" value="Employee"/> */
export type AppSide = 'web' | 'phone';

const NAMED: Readonly<Record<AppSide, string>> = { web: 'webSignedInAs', phone: 'phoneSignedInAs' };

/** true: the block names the person of this side, apart from its signedInAs */
export function namesSide(side: AppSide, params: Record<string, string>): boolean {
  return params[NAMED[side]] !== undefined;
}

/** the person the block names for this side; '' = none, its signedInAs counts. Named but empty = could not check, never the other person */
export function sideLogin(side: AppSide, params: Record<string, string>): string {
  if (!namesSide(side, params)) return '';
  const login = params[NAMED[side]].trim();
  if (!login || login.startsWith('${')) throw new SignInProblem(`No login is set for the ${side} in this test - choose one in the suite`);
  return login;
}

/** the parameters of the running test's block */
export function blockParams(): Record<string, string> {
  return (test.info().project.metadata as BlockMeta | undefined)?.params ?? {};
}

/** the person of the web side of the running test: its own, else the block's or the run's login as before */
export function webLogin(params: Record<string, string> = blockParams()): string {
  const both = params.signedInAs ?? ''; // read as is, not through param(): a login name holds no {run}
  return sideLogin('web', params) || runLogin(both.startsWith('${') ? '' : both);
}

/** the person a written test signs the phone in as (phoneSignInOnce(phoneLogin(), ...)): its own, else as webLogin */
export function phoneLogin(params: Record<string, string> = blockParams()): string {
  return sideLogin('phone', params) || webLogin({ signedInAs: params.signedInAs ?? '' });
}

/** the logins the blocks name for a side (a side with no login is said by its own test) */
export function sideLogins(side: AppSide, blocks: Array<Record<string, string>>): string[] {
  return blocks.map((p) => (namesSide(side, p) ? p[NAMED[side]].trim() : p.signedInAs ?? '')).filter((l) => l && !l.startsWith('${'));
}

/** "Employee could not sign in on the phone: ..." */
export function couldNotSignIn(login: string, side: AppSide, why: string): string {
  return `${login} could not sign in on the ${side}: ${why}`;
}
