import type { Made, RecordKind } from './recordKind';

// Beside recordKind.ts, not in it: a project may keep its own older text of that file, and it has none of these

/** a kind that may give every record of a name (RecordKind.idsOf) and name its address (RecordKind.addedAt) */
export type FoundKind = RecordKind & { idsOf?(entry: string): Promise<Made[]>; readonly addedAt?: string | readonly string[] };

/** the kind finds its records by their name; one without idsOf and idOf keeps ids: there the entry is the id */
export function byName(kind: Pick<FoundKind, 'idsOf' | 'idOf'>): boolean {
  return kind.idsOf !== undefined || kind.idOf !== undefined;
}

/** the records an entry stands for in the app now */
export async function recordsOf(kind: FoundKind, entry: string): Promise<Made[]> {
  if (kind.idsOf) return kind.idsOf(entry);
  if (!kind.idOf) return [{ entry, id: entry }];
  const one = await kind.idOf(entry);
  return one ? [one] : [];
}
