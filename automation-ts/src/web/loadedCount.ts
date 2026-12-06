import { Page } from '@playwright/test';
import { coveredNow } from './covers';
import { waitFor } from '../core/dynamicWait';
import { anyRequestOpen, requestsInFlight } from './netBusy';

/** a known loading layer holds the count back at most this long - one that never goes (opacity tricks) is no answer */
export const COVER_MS = 5_000;
/** the expected count is read twice this far apart */
export const CONFIRM_MS = 300;

/**
 * "0 rows" could be read while the search was still on its way, a pass that never saw the result. A
 * count is read only while the page is not loading - none of its own calls waiting for an answer and no known loading
 * layer (for the first 5 s) - and the expected count is seen on two reads 0.3 s apart. The count read last when the
 * expected one never came; -1 when the list never finished loading - never the expected count without having seen it.
 */
export async function countWhenLoaded(page: Page, count: () => Promise<number>, expected: number, seconds: number): Promise<number> {
  const start = Date.now();
  const until = start + seconds * 1000;
  let last: number | null = null;
  let matchedAt: number | undefined;
  // seen = the expected count read again CONFIRM_MS later; over = time is up with no match waiting to be confirmed
  const end = await waitFor(async () => {
    if (await busy(page, start)) matchedAt = undefined;
    else if ((last = await count()) !== expected) matchedAt = undefined;
    else if (matchedAt === undefined) matchedAt = Date.now();
    else if (Date.now() - matchedAt >= CONFIRM_MS) return 'seen';
    return Date.now() >= until && matchedAt === undefined && 'over';
  }, { maxMs: seconds * 1000 + CONFIRM_MS, everyMs: 150, lastingErrorFails: true });
  if (end === 'seen') return expected;
  return last !== null && last !== expected ? last : -1;
}

/**
 * a short call open, or a loading layer while it may still mean loading: the 5 s cap on the layer holds only when no call
 * at all is open (a search answering after 10 s+ under its spinner never reads as a mid-search 0)
 */
async function busy(page: Page, start: number): Promise<boolean> {
  if (requestsInFlight(page) > 0) return true;
  if (!(await coveredNow(page))) return false;
  return Date.now() - start < COVER_MS || anyRequestOpen(page);
}
