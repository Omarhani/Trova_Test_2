import { onSide, checkLineOn } from '../report/checkedOn';
import { checkTrue } from '../report/checks';
import { MissingData } from '../report/failureKind';
import { param } from '../run/blockParams';
import { holdsOwnStamp, STAMPS } from '../run/ownStamp';
import { runRecords } from '../run/runRecords';
import { phoneLogin, webLogin } from '../run/sideLogin';
import type { Made, RecordKind } from './recordKind';
import { ownRow, OwnRow, RecordList, RecordRow, sameWords } from './recordRows';
import { byName, recordsOf } from './recordsOf';

/** the longest a record may take to show its state on a side of the app */
const LIMIT_SECONDS = 60;
/** a list is looked at this long before it is loaded again (a page fills after it opens) */
const LOOK_MS = 4_000;
/** the rows shown first get this long before the list is scrolled */
const SCROLL_AFTER_MS = 1_500;
const EVERY_MS = 400;
/** and scrolled this often at most, so a list without an end is still loaded again */
const MOST_SCROLLS = 8;

/** how the last look ended: the record's row, or why there is none; ms = how long it took from the first look */
export interface RecordSeen extends OwnRow {
  ms: number;
}

export interface RecordClock {
  now(): number;
  pause(ms: number): Promise<void>;
}

const CLOCK: RecordClock = { now: () => Date.now(), pause: (ms) => new Promise((r) => setTimeout(r, ms)) };

/** the word the app shows for a state, from the suite; read before the record is sent - without it nothing can be checked after */
export function stateWord(parameter: string): string {
  const word = param(parameter, '').trim();
  if (!word) throw new MissingData(`Could not start - the suite does not say the word the app shows for a state: fill in ${parameter}`);
  return word;
}

/** another person may save the same plain name at any time: only a name with this run's own {run} is surely ours */
function ownNameOnly(kind: RecordKind, name: string): void {
  if (holdsOwnStamp(name, runRecords.newestFirst(STAMPS))) return;
  throw new MissingData(`Could not check the ${kind.noun} "${name}" - this run does not see its own {run} in the name, so it may be another person's. Put {run} in the name`);
}

/** a record the app refused was not saved all the same */
export async function checkNotSaved(kind: RecordKind, name: string): Promise<void> {
  ownNameOnly(kind, name);
  checkTrue(`The refused ${kind.noun} is not saved`, (await savedNow(kind, name)).length === 0);
}

/**
 * This run's own record shows this state on this side of the app - checked, with how long it took. The list is loaded again
 * before the first look and after every few seconds, up to the limit. The state's word comes from the suite, in the app's
 * language. Never seen = the app is asked whether the record was saved at all.
 */
export async function checkRecord(list: RecordList, kind: RecordKind, name: string, state: string, seconds = LIMIT_SECONDS,
  clock: RecordClock = CLOCK, login = list.side === 'web' ? webLogin() : phoneLogin()): Promise<void> {
  if (!state.trim()) throw new MissingData(`Could not check the ${kind.noun} - the suite does not say the word the app shows for its state`);
  ownNameOnly(kind, name);
  const seen = await recordBecomes(list, kind, name, state, seconds, clock);
  const where = onSide(list.side, login);
  const time = `${Math.round(seen.ms / 1000)} s`;
  if (!seen.row && seen.why) throw new MissingData(`Could not check the ${kind.noun} ${where} - ${seen.why}`);
  if (!seen.row) checkLineOn(list.side, login, `${await savedOrNot(kind, name, list.side)} (${kind.noun} "${name}", looked for ${time})`, false);
  else if (sameWords(seen.row.state, state)) checkLineOn(list.side, login, `The ${kind.noun} "${name}" shows "${seen.row.state.trim()}" ${where}, after ${time}`, true);
  else checkLineOn(list.side, login, `Expected: the ${kind.noun} "${name}" shows "${state}" ${where} / Actual: it shows "${seen.row.state.trim()}" after ${time}`, false);
}

/** looks until the record's own row shows the state; what the last look saw when the limit is over */
export async function recordBecomes(list: RecordList, kind: RecordKind, name: string, state: string, seconds: number,
  clock: RecordClock = CLOCK): Promise<RecordSeen> {
  const from = clock.now();
  const until = from + seconds * 1000;
  let saved: Made[] = [];
  let last: OwnRow = { why: '' };
  let asked = false;
  const look = async (): Promise<OwnRow> => {
    const rows = await list.rows();
    if (!asked && saved.length === 0 && rows.some((r) => r.number)) {
      asked = true; // once per load of the list: a record not saved yet has no number
      saved = await savedNow(kind, name);
    }
    if (saved.length > 1) return { why: `the app has ${saved.length} with this name, so the test cannot tell which one is its own` };
    return ownRow(rows, name, saved[0]?.id);
  };
  do {
    asked = false;
    await list.again(name);
    last = await onePass(list, look, (row) => sameWords(row.state, state), clock);
    if (last.row && sameWords(last.row.state, state)) break;
  } while (clock.now() < until);
  return { ...last, ms: clock.now() - from };
}

/**
 * The freshly loaded list looked at until the record shows as wanted, scrolled when it is not among the first rows. A pass
 * always ends by itself and is never cut short: a list still filling would read as "not shown".
 */
async function onePass(list: RecordList, look: () => Promise<OwnRow>, wanted: (row: RecordRow) => boolean, clock: RecordClock): Promise<OwnRow> {
  const from = clock.now();
  let scrolls = list.more ? MOST_SCROLLS : 0;
  for (;;) {
    const seen = await look();
    if (seen.row && wanted(seen.row)) return seen;
    const spent = clock.now() - from;
    const whole = seen.row !== undefined && seen.row.state.trim() !== ''; // a row cut by the screen's edge shows no state yet
    if (spent >= LOOK_MS && (whole || scrolls === 0)) return seen;
    if (!whole && scrolls > 0 && spent >= SCROLL_AFTER_MS) scrolls = (await list.more!()) ? scrolls - 1 : 0;
    else await clock.pause(EVERY_MS);
  }
}

/** the records with this name as the app has them now; none = the app does not have it */
async function savedNow(kind: RecordKind, name: string): Promise<Made[]> {
  const saved = await recordsOf(kind, name);
  return byName(kind) || (await kind.isThere(saved[0])) ? saved : [];
}

/** a record that does not show: was it saved? Only the app's own answer says so */
async function savedOrNot(kind: RecordKind, name: string, side: string): Promise<string> {
  try {
    return (await savedNow(kind, name)).length > 0 ? `Sent and saved, not shown on the ${side}` : 'Not saved';
  } catch (e) {
    return `Not shown on the ${side}, and could not check if it was saved: ${e instanceof Error ? e.message : String(e)}`;
  }
}
