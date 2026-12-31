import { sameWords, wordsIn } from '../core/sameWords';
import { compared, happened } from './checkWords';
import { expectedLines, unmarked } from './expectedMark';
import { emit } from './liveEvents';
import { checkSaid, matchesOf } from './looks';
import { ownWords } from './ownScreenCall';
import { savedAnswers } from './savedAnswers';
import { secretValues } from './secretValues';
import { nextStep } from './stepNumbers';

const hide = (t: string): string => secretValues.hide(t);

/**
 * The test's checks, each one shown in the platform's run as a check line ("Add employee · toast") - the TS twin of
 * myAssertEquals / myAssertContains / myAssertTrue. A check passes only on the value really read. Its line says what,
 * expected, seen, then ✓ or ✗ (checkWords); a secret of the run shows ***.
 */
export function checkEquals<T>(what: string, actual: T, expected: T): void {
  const ok = sameValue(actual, expected), line = compared(what, ok, show(expected), show(actual), hide);
  settle(what, ok, line, actual, { ...afterSave(what, actual, expected), ...values(ok, line, expected, actual) });
}

/** equal for a check: the same value, or the same words (sameWords) */
export function sameValue(actual: unknown, expected: unknown): boolean {
  return Object.is(actual, expected) || JSON.stringify(actual) === JSON.stringify(expected)
    || (typeof actual === 'string' && typeof expected === 'string' && sameWords(actual, expected));
}

/** checkEquals after an action whose state before was checked too (checkChange); both = the last one, all were as expected */
export function checkAfter(what: string, actual: unknown, expected: unknown, both: boolean): void {
  const ok = sameValue(actual, expected), line = compared(what, ok, show(expected), show(actual), hide);
  settle(what, ok, line, actual, { ...(both ? { both: true } : {}), ...values(ok, line, expected, actual) });
}

export function checkContains(what: string, actual: string, part: string): void {
  const ok = wordsIn(part)(actual), line = compared(what, ok, `to contain "${part}"`, `"${actual}"`, hide);
  settle(what, ok, line, actual, { ...afterSave(what, actual, part), ...values(ok, line, part, actual) });
}

/** why: the app's own words when it said no - shown with the failure */
export function checkTrue(what: string, actual: boolean, why = ''): void {
  settle(what, actual, happened(what, actual, why, hide), actual, afterSave(what));
}

/** what must be false (myAssertFalse) */
export function checkFalse(what: string, actual: boolean): void {
  settle(what, !actual, happened(what, !actual, actual ? 'it was true' : '', hide), actual, afterSave(what));
}

/**
 * a check of an Expected line after a save the app said yes to (checkSaved): compared words fail on wrong words, so the case is
 * proven; a yes / no or a count may look at nothing, so the case still needs its wrong-on-purpose test
 */
function afterSave(what: string, seen?: unknown, want?: unknown): { both?: boolean } {
  return expectedLines(what).x ? savedAnswers.checked(typeof seen === 'string' && typeof want === 'string' && want.trim() !== '') : {};
}

/**
 * a line in the step's own words (a set-up's "Made employee id 512", a clean-up's "Deleted work plan id 41", or its
 * "Expected: ... / Actual: ..."), shown as a check; stop = a failed one ends the test with that line
 */
export function checkLine(line: string, ok: boolean, stop = true): void {
  const shown = happened(line, ok, '', hide);
  if (stop) settle(line, ok, shown);
  else report(line, ok, shown);
}

const listeners = new Set<() => void>();

/** someone who acts after every check (the phone takes its picture); gives back how to stop */
export function afterEachCheck(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** shows the check line; a failed check stops the test with that same plain line (never "Expected: true Received: false") */
function settle(what: string, ok: boolean, line: string, seen?: unknown, more: Record<string, unknown> = {}): void {
  const m = ok ? undefined : matchesOf(seen);
  report(what, ok, line, m ? { ...more, m } : more);
  if (!ok) throw new Error(unmarked(line));
}

/**
 * a step that is one call: its line, with what it checked, what was sent and the whole answer (api); a failed one ends the
 * test. wrong = what was expected and what came back, or the reason when nothing could be checked
 */
export function checkCall(name: string, wrong: { expected: string; actual: string } | string | undefined, api: Record<string, unknown>): void {
  const quoted = (t: string): string => `"${t.replace(/"/g, "'")}"`;
  const line = wrong === undefined || typeof wrong === 'string' ? happened(name, wrong === undefined, wrong ?? '', hide)
    : compared(name, false, quoted(wrong.expected), quoted(wrong.actual), hide);
  report(name, wrong === undefined, line, { api });
  if (wrong !== undefined) throw new Error(unmarked(line));
}

const LONGEST_VALUE = 200;

/**
 * what a failed compare wanted and got, for its bug: the call with this code, the line with this value is the wrong one.
 * Only values that its line shows too: a hidden one is not told
 */
function values(ok: boolean, line: string, want: unknown, got: unknown): { want?: string; got?: string } {
  if (ok || ![want, got].every((v) => ['string', 'number', 'boolean'].includes(typeof v) && String(v).length <= LONGEST_VALUE)) return {};
  const said = ownWords(unmarked(line));
  return said === unmarked(line) && said.includes(String(want)) && said.includes(`seen ${show(got)} `) ? { want: String(want), got: String(got) } : {};
}

let made = 0;

/** how many checks this process made so far - a case that made none passes nothing */
export function checksMade(): number {
  return made;
}

function report(what: string, ok: boolean, line: string, more: Record<string, unknown> = {}): void {
  made++;
  checkSaid();
  emit('check', { n: nextStep(), ok, d: ownWords(unmarked(line)).slice(0, 300), c: ownWords(hide(unmarked(what))), ...expectedLines(what), ...more });
  for (const l of listeners) l();
}

function show(v: unknown): string {
  return typeof v === 'string' ? `"${v}"` : String(v);
}
