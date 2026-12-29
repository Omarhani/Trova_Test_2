import type { AppSide } from '../run/sideLogin';
import { checkEquals, checkLine } from './checks';
import { checkSide } from './checkSide';

/** what one side of the app shows, as a check that also names the side and its person ("... on the web as Manager") */
export function checkOn<T>(side: AppSide, login: string, what: string, actual: T, expected: T): void {
  checkSide.during({ side, as: login }, () => checkEquals(`${what}, ${onSide(side, login)}`, actual, expected));
}

/** the same for a line in its own words; a failed one ends the test with it */
export function checkLineOn(side: AppSide, login: string, line: string, ok: boolean): void {
  checkSide.during({ side, as: login }, () => checkLine(line, ok));
}

/** "on the web as Manager" */
export function onSide(side: AppSide, login: string): string {
  return `on the ${side}${login ? ` as ${login}` : ''}`;
}
