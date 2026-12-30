import * as older from './createdBefore';
import { holdsId } from './idInEntry';
import { checkLines, Lines, statusAndWords } from './lines';
import { madeRecords, MadeRecords } from './madeRecords';
import { forgetRecord, givenIds, isOwn, mayStillCome, wasSent } from './ownRecords';
import type { Made, RecordKind } from './recordKind';
import { byName, recordsOf } from './recordsOf';

/** waits this long; a test gives its own */
export type Pause = (ms: number) => Promise<void>;
export const PAUSE: Pause = (ms) => new Promise((done) => setTimeout(done, ms));
/** a Send the app never answered may be saved a little later: looked for again this often, a second apart */
const LATE_LOOKS = 5;
/** the ids of an entry that a clean-up left because the app's clock was not known yet */
const WAITS = '|waits|';
/** a project's own older createdBefore.ts does not tell */
const notSure = (records: MadeRecords, kind: RecordKind, id: string): boolean =>
  (older as { notSure?(records: MadeRecords, kind: RecordKind, id: string): boolean }).notSure?.(records, kind, id) ?? false;

/** one entry this run made, cleaned now; its failures */
export function cleanUpOne(kind: RecordKind, entry: string, records: MadeRecords = madeRecords, lines: Lines = checkLines,
  pause: Pause = PAUSE): Promise<string[]> {
  return guarded(kind, entry, lines, () => cleanOne(kind, entry, records, lines, pause));
}

/** "work plan id 41" */
function shown(kind: RecordKind, m: Made): string {
  return `${m.noun ?? kind.noun} id ${m.id}`;
}

/**
 * what the entry stands for in the app now: every record of that name, after the ones whose ids the app gave this run. One
 * kept with keep that no record has as its name may be an id: looked for as one too, so it is never said to be gone
 */
async function found(kind: RecordKind, entry: string, records: MadeRecords): Promise<Made[]> {
  const named = await recordsOf(kind, entry);
  const ids = givenIds(records, kind, entry);
  const byId = named.filter((m) => ids.includes(m.id));
  for (const id of ids.filter((i) => !named.some((m) => m.id === i))) if (await kind.isThere({ entry, id })) byId.push({ entry, id });
  const there = [...byId, ...named.filter((m) => !ids.includes(m.id))];
  const mayBeId = there.length === 0 && byName(kind) && !wasSent(records, kind, entry) && !isOwn(records, kind, entry, entry);
  return mayBeId && await kind.isThere({ entry, id: entry }).catch(() => false) ? [{ entry, id: entry }] : there;
}

/** the same; nothing there though the app never answered the Send = looked for again for a few seconds */
async function foundSoon(kind: RecordKind, entry: string, records: MadeRecords, pause: Pause): Promise<Made[]> {
  let there = await found(kind, entry, records);
  for (let look = 0; there.length === 0 && look < LATE_LOOKS && mayStillCome(records, kind, entry); look++) {
    await pause(1000);
    there = await found(kind, entry, records);
  }
  return there;
}

/**
 * Cleans every record the entry stands for; the failure lines. Each one is tried, also when the one before it stays. A name
 * that was sent, or kept twice, is asked for again after that: Send may have gone through twice, and a kind may give one
 * record at a time - then one that stays hides the others. An entry that holds the id stands for one record. One that is
 * left only because the app's clock is not known yet is kept for the next clean-up, which asks the app nothing before it is
 */
async function cleanOne(kind: RecordKind, entry: string, records: MadeRecords, lines: Lines, pause: Pause): Promise<string[]> {
  const waits = { key: kind.key + WAITS + entry, noun: kind.noun }, open = records.made(waits), again = wasSent(records, kind, entry) || keptTwice(records, kind, entry);
  if (!again && open.length > 0 && open.every((id) => notSure(records, kind, id))) return [];
  let there = await foundSoon(kind, entry, records, pause);
  if (there.length === 0) return nothingThere(kind, entry, records, lines);
  const failures: string[] = [];
  const seen = new Set<string>();
  while (there.length > 0) {
    for (const m of there) {
      seen.add(m.id);
      failures.push(...await guarded(kind, entry, lines, () => removeOne(kind, entry, m, records, lines)));
    }
    const twice = byName(kind) && keptTwice(records, kind, entry);
    const now = twice || wasSent(records, kind, entry) ? await found(kind, entry, records) : [];
    there = now.filter((m) => !seen.has(m.id));
    if (twice && !kind.idsOf && there.length === 0 && now[0] && !holdsId(entry, now[0].id) && await kind.isThere(now[0])) {
      lines.pass(`Not looked at: there may be another ${kind.noun} "${entry}" - the app gives one at a time, and this one stays. Look for it by this name`);
    }
  }
  const unsure = again ? [] : [...seen].filter((id) => notSure(records, kind, id));
  if (failures.length === 0 && unsure.length === 0) forgetRecord(records, kind, entry);
  if (failures.length === 0) for (const id of unsure) records.keep(waits, id);
  return failures;
}

/** kept more than once; a project's own older madeRecords.ts keeps the same entry once and does not tell */
function keptTwice(records: MadeRecords, kind: RecordKind, entry: string): boolean {
  return records.made(kind).filter((e) => e === entry).length > 1 || ((records as { keptTwice?(kind: RecordKind, entry: string): boolean }).keptTwice?.(kind, entry) ?? false);
}

/** kept by its name before Save (the app may never have made it), or already gone */
function nothingThere(kind: RecordKind, entry: string, records: MadeRecords, lines: Lines): string[] {
  const late = mayStillCome(records, kind, entry) ? `, looked for ${LATE_LOOKS} s. If it shows later, remove it by this name` : '';
  forgetRecord(records, kind, entry);
  lines.pass(`Nothing to delete - this run's ${kind.noun} "${entry}" is not there (read back: not found)${late}`);
  return [];
}

/** a name kept in a kind that keeps ids: that the app has no such id says nothing about the record */
function noSuchId(kind: RecordKind): string {
  return `the app has no ${kind.noun} with this id: it may be a name, and this kind keeps ids. Keep the id the app gave, or look for it by its name`;
}

/** deletes one record by its id and reads it back; one that is not surely this run's, or that the app keeps, is named */
async function removeOne(kind: RecordKind, entry: string, m: Made, records: MadeRecords, lines: Lines): Promise<string[]> {
  if (older.wasThere(records, kind, m.id)) {
    lines.pass(`Not deleted: ${shown(kind, m)} "${entry}" - the app says it was made before this run started, so it is left`);
    return [];
  }
  if (!isOwn(records, kind, entry, m.id)) {
    lines.pass(`Not deleted: ${shown(kind, m)} "${entry}" - this run cannot tell if it made it, because it does not see its own {run} in the name. Put {run} in the name${byName(kind) ? '' : ', or tell with sendAnswered that the app gave this id'}, or remove it by hand`);
    return [];
  }
  if (!byName(kind) && /\s/.test(entry) && !await kind.isThere(m)) { // a name, not an id: an app may say OK to deleting it
    lines.pass(`Not deleted: ${kind.noun} "${entry}" - ${noSuchId(kind)}`);
    return [];
  }
  const kept = await kind.keptBecause?.(m);
  if (kept) {
    lines.pass(`Not deleted: ${shown(kind, m)} - ${kept}`);
    return [];
  }
  const answer = await kind.delete(m);
  const verb = kind.done ?? 'Deleted';
  if (!answer.ok) return said(lines, `Expected: ${shown(kind, m)} ${verb.toLowerCase()} / Actual: ${statusAndWords(answer.status, answer.message)}`);
  const after = verb === 'Deleted' ? 'the delete' : `it was ${verb.toLowerCase()}`;
  if (await kind.isThere(m)) return said(lines, `Expected: ${shown(kind, m)} is gone / Actual: it is still there after ${after}`);
  lines.pass(`${verb} ${shown(kind, m)}`);
  return [];
}

/** a record a test deleted itself, read back now; its failures */
export function readBackOne(kind: RecordKind, entry: string, records: MadeRecords, lines: Lines, pause: Pause): Promise<string[]> {
  return guarded(kind, entry, lines, () => readBack(kind, entry, records, lines, pause));
}

/** a record a test deleted itself: proved gone by a read, else deleted now like any other */
async function readBack(kind: RecordKind, entry: string, records: MadeRecords, lines: Lines, pause: Pause): Promise<string[]> {
  const there = await found(kind, entry, records);
  for (const m of there) if (await kind.isThere(m)) return cleanOne(kind, entry, records, lines, pause);
  const mayBeName = !byName(kind) && /\s/.test(entry) && !givenIds(records, kind, entry).includes(entry);
  forgetRecord(records, kind, entry);
  if (mayBeName) lines.pass(`Not proved gone: ${kind.noun} "${entry}" - ${noSuchId(kind)}`);
  else lines.pass(`Nothing to delete - the test already deleted ${there.length > 0 ? shown(kind, there[0]) : `${kind.noun} "${entry}"`} (read back: gone)`);
  return [];
}

/** a call that broke (no answer, sign-in refused) fails that record with its words - the others are still cleaned */
async function guarded(kind: RecordKind, entry: string, lines: Lines, run: () => Promise<string[]>): Promise<string[]> {
  try {
    return await run();
  } catch (e) {
    return said(lines, `Expected: this run's ${kind.noun} "${entry}" deleted / Actual: ${e instanceof Error ? e.message : String(e)}`);
  }
}

function said(lines: Lines, line: string): string[] {
  lines.fail(line);
  return [line];
}
