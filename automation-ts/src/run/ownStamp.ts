import { test } from '@playwright/test';
import type { BlockMeta } from './blockParams';
import { RUN_STAMP } from './runStamp';

/** the suite parameter in which the runner names what it filled in for {run} and each {run:KEY} of this run: "s1,s2" */
export const RUN_STAMPS = 'trova.run.stamps';

/** where the run's records keep the stamps their names hold: a clean-up block in another worker knows them again */
export const STAMPS = '|stamps';

/** the text holds a stamp of this run (kept = the ones under STAMPS), so only this run can have given it */
export function holdsOwnStamp(text: string, kept: string[]): boolean {
  return ownStampsIn(text).length > 0 || kept.some((s) => holds(text, s));
}

/** in any case: a job number or a user name may be made from the stamp in big or small letters */
const holds = (text: string, stamp: string): boolean => text.toLowerCase().includes(stamp.toLowerCase());

/** this run's own stamps the text holds; none = the text may be the same in another run, or an older runner named no stamps */
export function ownStampsIn(text: string): string[] {
  return [RUN_STAMP, ...named()].filter((s) => s.length >= 6 && holds(text, s));
}

function named(): string[] {
  try {
    const params = (test.info().project.metadata as BlockMeta | undefined)?.params;
    return (params?.[RUN_STAMPS] ?? '').split(',').map((s) => s.trim());
  } catch {
    return []; // not in a test: no suite is known here
  }
}
