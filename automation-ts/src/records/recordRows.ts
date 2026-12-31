import { oneLine, plain } from '../core/plainWords';
import type { AppSide } from '../run/sideLogin';

/** one row of a list, read in one piece: the record's name (its note), its state, its number when the page shows one */
export interface RecordRow {
  name: string;
  state: string;
  /** the record's id as the app's API gives it; left out = the page shows none */
  number?: string;
}

/** a list of records on one side of the app - its page or screen object says how it is read */
export interface RecordList {
  side: AppSide;
  /** the list loaded again from the app (the page opened again, the phone's list pulled down) - never what it showed before */
  again(name: string): Promise<void>;
  /** the rows shown now */
  rows(): Promise<RecordRow[]>;
  /** scrolls to the next rows; false = the end */
  more?(): Promise<boolean>;
}

/** the record's own row, or why the list cannot tell it ("" = it is just not there) */
export interface OwnRow {
  row?: RecordRow;
  why: string;
}

/** the same words: big and small letters, spaces and the Arabic letters writers mix up count as one */
export const sameWords = (a: string, b: string): boolean => plain(a) !== '' && plain(a) === plain(b);

/**
 * The one row of this record: by its number when the page shows numbers, else by its whole name. A name the list cuts and a
 * name two rows show are never taken - another record may start the same.
 */
export function ownRow(rows: RecordRow[], name: string, id: string | undefined): OwnRow {
  const mine = rows.filter((r) => (r.number ? oneLine(r.number) === id : sameWords(r.name, name)));
  if (mine.length === 1) return { row: mine[0], why: '' };
  if (mine.length > 1) return { why: `${mine.length} rows show "${name}", so the test cannot tell which one is its own` };
  const other = rows.find((r) => r.number && sameWords(r.name, name));
  if (other) return { why: `a row shows "${name}" with number ${oneLine(other.number!)}, the app gave ${id ?? 'none'}, so the test cannot tell if it is its own` };
  const cut = rows.find((r) => !r.number && isCut(r.name, name));
  return { why: cut ? `the list cuts the name ("${oneLine(cut.name)}"), so the test cannot tell its own record - use a shorter one` : '' };
}

/** "Family tr…" of "Family trip 41" */
function isCut(shown: string, name: string): boolean {
  const [start, end, ...more] = oneLine(shown).split(/…|\.{3}/).map(plain);
  return end !== undefined && more.length === 0 && plain(name).startsWith(start) && plain(name).endsWith(end);
}
