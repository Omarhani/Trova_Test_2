import * as fs from 'node:fs';
import * as path from 'node:path';
import { emit } from '../../report/liveEvents';
import { nextStep } from '../../report/stepNumbers';
import { runSignInDir } from '../../signin/runSignInBook';

/** the app did not take the run's sign-in over into the new browser: the case goes on in the first one */
export class NotTaken extends Error {}

/** in the run's own sign-in folder, deleted with it at the run's start and end */
const file = (): string => path.join(runSignInDir(), 'no-new-browser.txt');

/** why no pass of this run is in a new browser, for every later case of the round; undefined = one is */
export const noNewBrowser = {
  why(): string | undefined {
    try { return fs.readFileSync(file(), 'utf8'); } catch { return undefined; }
  },
  keep(why: string): void {
    fs.mkdirSync(runSignInDir(), { recursive: true });
    fs.writeFileSync(file(), why, 'utf8');
  },
};

/** told with each case of that round, never counted as a check: nobody takes the pass for one in a new browser */
export function sayNoNewBrowser(why: string): void {
  const line = `No pass was in a new browser: the app does not take its sign-in over into one (${why}). This pass went on in the first browser`;
  emit('check', { n: nextStep(), ok: true, d: line, c: line });
}
