import { holdsOwnStamp, ownStampsIn, STAMPS } from '../run/ownStamp';
import { wasThere } from './createdBefore';
import { besideId, endsWithId } from './idInEntry';
import { IDS } from './keptProof';
import type { MadeRecords, RecordKey } from './madeRecords';
import { addedHere, AT } from './ownAddress';
import { byName, FoundKind } from './recordsOf';

// What a run knows of a record it sent, kept in the made records under keys of their own ("employee|sends"). Beside
// madeRecords.ts, not in it: a project may keep its own older text of that file, so only its keep, made and forget are used

const SENDS = '|sends';
const ANSWERS = '|answers';

const part = (kind: RecordKey, list: string): RecordKey => ({ key: kind.key + list, noun: kind.noun });

/** the entries of this name in a counted list ("1|name", "2|name"): made records keep the same text once */
function times(records: MadeRecords, kind: RecordKey, list: string, name: string): string[] {
  return records.made(part(kind, list)).filter((e) => e.slice(e.indexOf('|') + 1) === name);
}

function count(records: MadeRecords, kind: RecordKey, list: string, name: string): void {
  records.keep(part(kind, list), `${times(records, kind, list, name).length + 1}|${name}`);
}

/** kept by its name right before it is sent; a second try sends once more */
export function keepSent(records: MadeRecords, kind: RecordKey, name: string): void {
  records.keep(kind, name);
  for (const stamp of ownStampsIn(name)) records.keep({ key: STAMPS, noun: 'stamp' }, stamp); // own older texts of both records files keep none
  count(records, kind, SENDS, name);
}

/** the app answered the Send: with the id of the record it made, or (no id) that it made none */
export function keepAnswer(records: MadeRecords, kind: RecordKey, name: string, id?: string): void {
  count(records, kind, ANSWERS, name);
  if (id !== undefined) records.keep(part(kind, IDS + name), id);
}

/** kept by keepBeforeSend: more than one record may have the name */
export function wasSent(records: MadeRecords, kind: RecordKey, name: string): boolean {
  return times(records, kind, SENDS, name).length > 0;
}

/** one Send of this name had no answer yet: the app may still save it */
export function mayStillCome(records: MadeRecords, kind: RecordKey, name: string): boolean {
  return times(records, kind, SENDS, name).length > times(records, kind, ANSWERS, name).length;
}

/** a kind as this file reads it */
type OwnKind = RecordKey & Pick<FoundKind, 'idsOf' | 'idOf' | 'addedAt'>;

/** the ids the app gave this run for the name; one kept by its id counts only when it was added where this kind is */
export function givenIds(records: MadeRecords, kind: OwnKind, name: string): string[] {
  const ids = records.made(part(kind, IDS + name)), here = addedAsSuch(records, kind, name);
  if (here === undefined) return ids;
  if (!here) return [];
  return kind.addedAt ? [name] : ids;
}

/** addedHere, unless the suite told it itself with sendAnswered */
function addedAsSuch(records: MadeRecords, kind: OwnKind, id: string): boolean | undefined {
  return times(records, kind, ANSWERS, id).length > 0 ? undefined : addedHere(records, kind, id);
}

/**
 * surely this run's own: its name holds this run's stamp, or the app gave this run its id. A plain name never is, also when
 * the app uses the name as the id: once a test deleted ours, another person may have it. What a kind that keeps ids was given
 * with keep is an id the app gave, unless it reads like a name, and so is the end of an entry like "Employee|41". A number beside
 * a name ("123 Annual leave") is one only when the app gave it this run, and no more once a test deleted that record. For a
 * kind that names its address an id the app gave at another one is none. A record the app says is older than the run never is
 */
export function isOwn(records: MadeRecords, kind: OwnKind, name: string, id: string): boolean {
  if (wasThere(records, kind, id)) return false;
  if (holdsOwnStamp(name, records.made({ key: STAMPS, noun: 'stamp' }))) return true;
  const elsewhere = kind.addedAt !== undefined && addedAsSuch(records, kind, id) === false;
  if (!elsewhere && !wasSent(records, kind, name) && (endsWithId(name, id) || (id === name && !byName(kind) && !/\s|^\D*$/.test(id))
    || (besideId(name, id) && !records.deletedByTestOf(kind).includes(name) && givenIds(records, kind, id).includes(id)))) return true;
  return givenIds(records, kind, name).includes(id) && (id !== name || !records.deletedByTestOf(kind).includes(name));
}

/** the record is proved gone: off every list */
export function forgetRecord(records: MadeRecords, kind: RecordKey, entry: string): void {
  records.forget(kind, entry);
  for (const list of [SENDS, ANSWERS]) for (const e of times(records, kind, list, entry)) records.forget(part(kind, list), e);
  for (const list of [IDS, AT]) for (const e of records.made(part(kind, list + entry))) records.forget(part(kind, list + entry), e);
}
