import type { MadeRecords, RecordKey } from './madeRecords';
import type { FoundKind } from './recordsOf';

/** the addresses that answered with an id this run kept ("employee|at|41"); "?" before one that is no plain list of records */
export const AT = '|at|';
/** the addresses the kinds of this run name: "employee|/api/employees" */
const NAMED: RecordKey = { key: '|addresses', noun: 'address' };

/** "POST /api/requests", "https://app.com/api/requests?draft=true" -> its parts, in small letters */
function partsOf(address: string): string[] {
  return address.replace(/^\w+\s+/, '').replace(/^\w+:\/\/[^/]+/, '').replace(/[?#].*$/, '').toLowerCase().split('/').filter(Boolean);
}

/** the call went to the named address, whatever stands before it (/hr/api/requests); {id} is any one part */
function isAt(called: string, named: string): boolean {
  const want = partsOf(named), got = partsOf(called).slice(-want.length);
  return want.length > 0 && want.length === got.length && want.every((part, i) => /^(\{.+\}|:.+)$/.test(part) || part === got[i]);
}

/** a kind may name one address, or a list of them */
const addressesOf = (addedAt: string | readonly string[]): readonly string[] => (typeof addedAt === 'string' ? [addedAt] : addedAt);

/** the run's other blocks then know that these addresses add records of this kind only */
export function sayAddress(records: MadeRecords, key: RecordKey): void {
  for (const address of addressesOf((key as FoundKind).addedAt || [])) {
    const said = `${key.key}|${address}`;
    if (!records.made(NAMED).includes(said)) records.keep(NAMED, said);
  }
}

/**
 * Did the app give this id for a record of this kind? Yes = at an address the kind names; for a kind that names none, at a
 * list of records no other kind names. undefined = no answer 201 with this id was seen
 */
export function addedHere(records: MadeRecords, kind: RecordKey & Pick<FoundKind, 'addedAt'>, id: string): boolean | undefined {
  const at = records.made({ key: kind.key + AT + id, noun: kind.noun });
  if (at.length === 0) return undefined;
  const { addedAt } = kind;
  if (addedAt) return at.some((a) => addressesOf(addedAt).some((named) => isAt(a.replace(/^\?/, ''), named)));
  const others = records.made(NAMED).map((said) => [said.slice(0, said.lastIndexOf('|')), said.slice(said.lastIndexOf('|') + 1)]);
  return at.some((a) => !a.startsWith('?') && !others.some(([key, address]) => key !== kind.key && isAt(a, address)));
}
