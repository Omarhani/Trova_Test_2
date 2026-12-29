import type { Locator } from '@playwright/test';
import { answerWithin } from '../core/dynamicWait';
import { emit } from '../report/liveEvents';
import { looked, Matches, matchWords } from '../report/looks';
import { inClosedPart, LIST_CLOSED } from './closedPart';

/** the matches a person can see: on the screen, or reached by scrolling */
export const shownOnly = (all: Locator): Locator => all.filter({ visible: true });

/**
 * How many of the matches a person can see; what the page's words say about hidden rows is never read. None shown in a part
 * that is closed = a plain error, never 0. The choices of a shown select box count.
 */
export async function shownCount(all: Locator): Promise<number> {
  const shown = await shownOnly(all).count() || await all.evaluateAll(choicesOfShownBoxes);
  if (shown === 0 && await inClosedPart(all)) throw new Error(LIST_CLOSED);
  return shown;
}

/** all matches now and the shown ones; undefined when the page does not answer within 2 s */
const matchesNow = (all: Locator): Promise<Matches | undefined> =>
  answerWithin(Promise.all([all.count(), shownOnly(all).count()]).then(([found, shown]) => ({ found, shown })), 2_000, undefined);

/** the value a read gives, kept with its matches for the check that fails on it */
export async function readFrom<T>(all: Locator, value: T): Promise<T> {
  const m = await matchesNow(all);
  return m ? looked(value, m) : value;
}

/** a step that did not find its element says what is there */
export async function sayMatches(all: Locator): Promise<void> {
  const m = await matchesNow(all);
  if (m) emit('log', { kind: 'matches', m, text: `Looked for: ${matchWords(m)}` });
}

/** runs in the page: the matches that are choices of a select box on the screen */
const choicesOfShownBoxes = (all: Element[]): number =>
  all.filter((e) => e instanceof HTMLOptionElement && e.closest('select')?.checkVisibility({ visibilityProperty: true })).length;
