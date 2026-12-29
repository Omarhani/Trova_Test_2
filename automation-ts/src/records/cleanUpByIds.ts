import { cleanUpOne, Pause, PAUSE, readBackOne } from './cleanUpOne';
import { checkLines, Lines } from './lines';
import { madeRecords, MadeRecords } from './madeRecords';
import { sayAddress } from './ownAddress';
import type { RecordKind } from './recordKind';

export type { Lines } from './lines';

/**
 * Rule 2: the clean-up deletes exactly the records this run made, by id - one it cannot tell apart from somebody else's is
 * only named (ownRecords.isOwn). Each delete must be answered ok AND a follow-up read must prove the record gone - one line
 * each ("Deleted work plan id 41"). Nothing made = one line "Nothing to delete - this run made no work plan". A list alone never counts, a failed delete never
 * passes. Every record is tried; the failures are given back (cleanUpRun fails the block on them).
 */
export async function cleanUpKind(kind: RecordKind, records: MadeRecords = madeRecords, lines: Lines = checkLines, pause: Pause = PAUSE): Promise<string[]> {
  const made = records.made(kind);
  const byTest = records.deletedByTestOf(kind);
  if (made.length === 0 && byTest.length === 0) {
    lines.pass(`Nothing to delete - this run made no ${kind.noun}`);
    return [];
  }
  const failures: string[] = [];
  for (const entry of byTest) failures.push(...await readBackOne(kind, entry, records, lines, pause));
  for (const entry of new Set(made)) failures.push(...await cleanUpOne(kind, entry, records, lines, pause));
  return failures;
}

/** every kind cleaned; the block FAILS once at the end with every record that is not proved gone */
export async function cleanUpRun(kinds: RecordKind[], records: MadeRecords = madeRecords, lines: Lines = checkLines, pause: Pause = PAUSE): Promise<void> {
  const failures: string[] = [];
  for (const kind of kinds) sayAddress(records, kind);
  for (const kind of kinds) failures.push(...await cleanUpKind(kind, records, lines, pause));
  if (failures.length > 0) throw new Error(failures.join('\n'));
}
