import { checkAfter, checkLine, sameValue } from '../report/checks';
import { unmarked } from '../report/expectedMark';
import { MissingData } from '../report/failureKind';
import { leftRecord } from '../run/leftRecord';
import { callsWaiting } from '../web/netBusy';

type Value = string | number | boolean;
/** what a page method takes and gives back for a value written in the test: 1 -> number, 'Mona' -> string */
type Kind<T> = T extends number ? number : T extends string ? string : boolean;

/** one thing the app shows of this test's own record, read by the same method before and after the action */
export interface Reading<T extends Value> {
  what: string;
  /** a page or screen method that takes the record's own value: (want) => requests.rowsOf(name, want) */
  read(want: Kind<T>): Promise<Kind<T>>;
  /** the exact state before: 1 row, "Mona" - never what the page is asked for a moment earlier */
  before: T;
  after: T;
}

interface AnyReading {
  what: string;
  read(want: Value): Promise<Value>;
  before: Value;
  after: Value;
}

export interface ChangeClock {
  now(): number;
  pause(ms: number): Promise<void>;
}

const CLOCK: ChangeClock = { now: () => Date.now(), pause: (ms) => new Promise((r) => setTimeout(r, ms)) };
/** a state may show late: it is read again up to this long (a reader that waits by itself has its own limit) */
const LIMIT_MS = 15_000;
const EVERY_MS = 400;
/** a list that does not show it yet is opened or searched again this often */
const AGAIN_MS = 4_000;
/** the app still works on the action while one of its calls was open on the last looks */
const QUIET_LOOKS = 3;
const QUIET_EVERY_MS = 150;

/**
 * The proof of an add, an edit or a delete: this test's own record is seen in its old state, the action is done, and the
 * same reading shows the new state - delete: 1 row, then 0; add: 0, then 1; edit: the old value, then the new one. A reading
 * that finds nothing stops before the action: the test could not check, it is never Passed.
 * again = opens the list or searches it by the record's own value. It is done before each of the two readings: a row that only
 * the screen took away is back then.
 */
export async function checkChange<const T extends readonly Value[]>(readings: { [K in keyof T]: Reading<T[K]> }, action: () => Promise<unknown>,
  again: () => Promise<unknown>, clock: ChangeClock = CLOCK): Promise<void> {
  const all = readings as unknown as AnyReading[];
  if (all.length === 0) throw new MissingData('Could not check - nothing of the record is read before and after');
  for (const r of all) {
    if (sameValue(r.before, r.after)) throw new MissingData(`Could not check ${unmarked(r.what)} - it is ${shown(r.before)} before and after, so it cannot show that the app did anything`);
  }
  await again();
  for (const r of all) {
    const seen = await becomes(r, r.before, again, clock);
    const ok = sameValue(seen, r.before);
    checkLine(`${r.what}, before: ${ok ? shown(seen) : `Expected: ${shown(r.before)} / Actual: ${shown(seen)}`}`, ok, false);
    if (!ok) throw new MissingData(`Could not check ${unmarked(r.what)} - before the action Expected: ${shown(r.before)} / Actual: ${shown(seen)}`);
  }
  await action();
  await answered(clock);
  await again();
  for (const [i, r] of all.entries()) checkAfter(`${r.what}, after`, await becomes(r, r.after, again, clock), r.after, i === all.length - 1);
  if (all.some((r) => r.before && !r.after)) leftRecord.wentAway();
}

/** the app's page got its answers: a list opened earlier would cut the action off, or show the record as it was */
async function answered(clock: ChangeClock): Promise<void> {
  const until = clock.now() + LIMIT_MS;
  for (let quiet = 0; callsWaiting() !== undefined && quiet < QUIET_LOOKS && clock.now() < until;) {
    quiet = callsWaiting() === 0 ? quiet + 1 : 0;
    if (quiet < QUIET_LOOKS) await clock.pause(QUIET_EVERY_MS);
  }
}

/** reads until it is as wanted, or the limit is over; "nothing there" is read twice, as a list still loading shows nothing too */
async function becomes(r: AnyReading, want: Value, again: () => Promise<unknown>, clock: ChangeClock): Promise<Value> {
  const until = clock.now() + LIMIT_MS;
  const sure = want === 0 || want === false || want === '' ? 2 : 1;
  let same = 0;
  let asked = clock.now();
  for (;;) {
    const seen = await r.read(want);
    same = sameValue(seen, want) ? same + 1 : 0;
    if (same >= sure || (same === 0 && clock.now() >= until)) return seen;
    await clock.pause(EVERY_MS);
    if (same > 0 || clock.now() - asked < AGAIN_MS) continue;
    await again();
    asked = clock.now();
  }
}

const shown = (v: Value): string => (typeof v === 'string' ? `"${v}"` : String(v));
