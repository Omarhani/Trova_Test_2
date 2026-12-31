import { ownStampsIn, STAMPS } from '../run/ownStamp';
import { OLDER, olderIn } from './createdBefore';
import { givenAt, takeGiven } from './givenByApp';
import { AT } from './ownAddress';

/** the list of the ids the app gave this run for an entry ("employee|ids|Trip 41"), or the id itself ("employee|ids|41") */
export const IDS = '|ids|';

/**
 * What proves that a kept entry is this run's own, written beside it so the last block, in another process, knows it too:
 * this run's stamps in it, the id the app gave for a new record that it is or holds, and the addresses that gave it. As
 * [list, value].
 */
export function proofsOf(key: string, entry: string): [string, string][] {
  const stamps = ownStampsIn(entry).map((s): [string, string] => [STAMPS, s]);
  const list = key.includes(IDS); // sendAnswered: the answer is used up, and the list is written already
  if (!list && key.includes('|')) return stamps;
  const kind = key.split(IDS)[0]; // a project's own older givenByApp.ts has no givenAt
  const older = olderIn(entry).map((id): [string, string] => [kind + OLDER, id]);
  const at = (givenAt?.(entry, kind) ?? []).map(([id, address]): [string, string] => [key + AT + id, address]);
  const id = takeGiven(entry, kind);
  if (list) return [...stamps, ...older];
  return id === undefined ? [...stamps, ...older, ...at] : [...stamps, ...older, ...at, [key + IDS + id, id]];
}
