import * as fs from 'node:fs';
import * as path from 'node:path';
import { runSignInDir } from '../../signin/runSignInBook';

/** what the run knows of a login's language, for every later case (a file: the cases run in processes one after another) */
export interface LanguageNote {
  /** the page's menus, buttons and titles as the first rounds showed them */
  words?: string[];
  /** the language the round in the new browser is in for this login; '' = the usual one, never tried again */
  now?: string;
  /** words the app shows and what they are in its other language, as the page methods wrote them (asWritten) */
  pairs?: [string, string][];
  /** a save of the case was stopped: it ends as "could not check" */
  stopped?: boolean;
}

const file = (login: string): string => path.join(runSignInDir(), `language-${Buffer.from(login).toString('hex')}.json`);

/** in the run's own sign-in folder, deleted with it at the run's start and end */
export const languageNotes = {
  of(login: string): LanguageNote {
    try { return JSON.parse(fs.readFileSync(file(login), 'utf8')) as LanguageNote; } catch { return {}; }
  },
  add(login: string, more: LanguageNote): void {
    fs.mkdirSync(runSignInDir(), { recursive: true });
    fs.writeFileSync(file(login), JSON.stringify({ ...languageNotes.of(login), ...more }), { encoding: 'utf8', mode: 0o600 });
  },
};
