import { ScreenSnapshot } from './screenSnapshot';
import { lookHarder as harder } from '../core/lookHarder';

/** what a harder look needs of the phone */
export interface HarderPhone {
  /** waits until the screen stops changing (a loading list, an animation) */
  settle: () => Promise<void>;
  /** the screen now: one page tree */
  look: () => Promise<ScreenSnapshot>;
  /** one swipe up (shows what is below) */
  swipeUp: () => Promise<void>;
}

/** every word of the screen in order: two equal reads = the screen did not move */
const wordsOf = (s: ScreenSnapshot): string => s.nodes.map((n) => `${n.id}|${n.text || n.desc}`).join('\n');

/**
 * on the phone: settle, read again, swipe to the end (core lookHarder, the same rule as the web).
 * Both languages are in the written locator itself (its id first, else its words and their other-language twin).
 */
export function lookHarder(p: HarderPhone, selector: string): Promise<ScreenSnapshot | undefined> {
  return harder({ settle: p.settle, look: p.look, scroll: p.swipeUp, has: (s) => s.has(selector), same: (a, b) => wordsOf(a) === wordsOf(b) });
}
