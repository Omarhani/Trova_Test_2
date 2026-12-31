/** at most this many scrolls to the end of a long screen or page (as the phone's scrollTo) */
const MOST_SCROLLS = 10;

/** what a harder look needs of the phone or the browser */
export interface HarderLook<S> {
  /** waits until the screen stops changing (a loading list, a loading layer, an animation) */
  settle: () => Promise<void>;
  /** the screen now */
  look: () => Promise<S>;
  /** one scroll down (shows what is below) */
  scroll: () => Promise<void>;
  /** the control is on this screen */
  has: (s: S) => boolean;
  /** two reads are the same: the screen did not move (its end) */
  same: (a: S, b: S) => boolean;
}

/**
 * a control not there at once is looked for once more before "not there" - the screen settles,
 * is read once more, then scrolled to its end (stops when the screen stops moving, at most 10 scrolls), the control checked
 * after each. Runs only on the failing path, so a control that is there costs nothing. The screen with it, else undefined.
 * One rule for the phone (phoneLookHarder) and the web (webLookHarder).
 */
export async function lookHarder<S>(p: HarderLook<S>): Promise<S | undefined> {
  await p.settle();
  let s = await p.look();
  for (let i = 0; !p.has(s); i++) {
    if (i === MOST_SCROLLS) return undefined;
    const before = s;
    await p.scroll();
    s = await p.look();
    if (!p.has(s) && p.same(s, before)) return undefined; // the end of the screen
  }
  return s;
}
