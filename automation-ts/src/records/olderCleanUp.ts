import type { MadeRecords, RecordKey } from './madeRecords';
import { isOwn, wasSent } from './ownRecords';
import type { Made } from './recordKind';
import type { FoundKind } from './recordsOf';

/** a project's own older text of this file reads idOf only: a kind with only idsOf looks to it like one that keeps ids */
export const TAKE_NEW = 'This project keeps its own older src/records/cleanUpByIds.ts: take Trova\'s version of that file';

/**
 * A kind with only idsOf gets an idOf too, before any clean-up reads it: the newer clean-up asks idsOf first and never calls
 * it, an own older one then finds the record by its name, and never deletes the name as if it were an id.
 */
export function readableByOlder(records: MadeRecords, key: RecordKey): void {
  const kind = key as FoundKind;
  if (!kind.idsOf || kind.idOf || !Object.isExtensible(kind)) return;
  Object.defineProperty(kind, 'idOf', { value: (entry: string) => theOneOwn(records, kind, entry), configurable: true });
}

/** this run's one record of the name; undefined = none is there. The older clean-up deletes one without a question, so any doubt stops it */
async function theOneOwn(records: MadeRecords, kind: FoundKind, entry: string): Promise<Made | undefined> {
  const there = await kind.idsOf!(entry);
  if (there.length === 1 && isOwn(records, kind, entry, there[0].id)) return there[0];
  const asId = there.length === 0 && !wasSent(records, kind, entry) && await kind.isThere({ entry, id: entry }).catch(() => false);
  if (there.length === 0 && !asId) return undefined;
  const ids = asId ? entry : there.map((m) => m.id).join(', ');
  throw new Error(`not deleted: ${kind.noun} id ${ids} "${entry}" - it cannot be told here which of them this run made. ${TAKE_NEW}, or remove it by hand`);
}
