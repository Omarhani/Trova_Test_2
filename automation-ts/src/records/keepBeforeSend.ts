import { MissingData } from '../report/failureKind';
import { cleanUpOne } from './cleanUpOne';
import { checkLines, Lines } from './lines';
import { madeRecords, MadeRecords } from './madeRecords';
import { givenIds, isOwn, keepAnswer, keepSent } from './ownRecords';
import type { RecordKind } from './recordKind';
import { byName, recordsOf } from './recordsOf';

/**
 * A record this test is about to make, kept by its unique name before it is sent - so the clean-up finds it when the test
 * stops right at Send. The app is asked first: a record that has this name already would be checked in its place, so the test
 * stops. One that an earlier try of this run left is removed first. A name without {run} is kept too, but the clean-up only
 * names what has it: another person may use the same name at the same time.
 */
export async function keepBeforeSend(kind: RecordKind, name: string, records: MadeRecords = madeRecords, lines: Lines = checkLines): Promise<void> {
  if (!byName(kind)) throw new Error(`The ${kind.noun} is kept by its name, so its kind needs idsOf or idOf`);
  const there = await recordsOf(kind, name);
  if (there.length > 0) await makeRoom(kind, name, there.every((m) => isOwn(records, kind, name, m.id)), records, lines);
  keepSent(records, kind, name);
}

/** the app answered the Send: with the new record's id, or without one when it made none. The clean-up then need not guess */
export function sendAnswered(kind: RecordKind, name: string, id?: string | number, records: MadeRecords = madeRecords): void {
  keepAnswer(records, kind, name, id === undefined ? undefined : String(id));
}

/** the name is taken: only an earlier try's own record is removed; what stays is still named by the last block */
async function makeRoom(kind: RecordKind, name: string, own: boolean, records: MadeRecords, lines: Lines): Promise<void> {
  if (!records.made(kind).includes(name)) {
    throw new MissingData(`Could not start - the app already has a ${kind.noun} "${name}" that this run did not make. Put {run} in the name, so it is new in every run`);
  }
  if (!own) {
    throw new MissingData(`Could not start - the app has a ${kind.noun} "${name}" and this run cannot tell if it made it. Put {run} in the name, so it is new in every run`);
  }
  const ids = givenIds(records, kind, name);
  const failed = await cleanUpOne(kind, name, records, lines);
  if (failed.length === 0 && (await recordsOf(kind, name)).length === 0) return;
  records.keep(kind, name);
  for (const id of ids) keepAnswer(records, kind, name, id);
  throw new MissingData(`Could not start - an earlier try of this run left the ${kind.noun} "${name}" in the app and it could not be removed`);
}
