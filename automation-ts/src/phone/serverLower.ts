import { Bounds } from '../core/checkTap';
import { ScreenNode, ScreenSnapshot } from './screenSnapshot';

/**
 * The run's server is lower (or higher) in the app's server list than the screen shows: the list is dragged slowly, the
 * finger on the servers themselves, until the server shows or both ends of the list were seen. A drag
 * that would start and end on one server (servers side by side) presses it, so it is not made.
 */

/** drags of one whole search, and its time */
const MOST = 20;
const SEARCH_MS = 30_000;
/** of the list's height: the last rows of one look are the first of the next */
const SHARE = 0.6;
/** of the screen's height, the tallest status bar of Android and iPhone: a finger that comes down from there pulls the notifications */
const STATUS_BAR = 0.07;
/** a row cut by the list's edge is not tapped: one more drag */
const WHOLE = 0.6;
const SETTLE_SECONDS = 3;

export interface ListHands {
  /** one finger drag; element = the words of the step (the first drag of a look), none = said already */
  drag(from: [number, number], to: [number, number], ms: number, element?: string): Promise<void>;
  lookUntil(match: (s: ScreenSnapshot) => boolean, seconds: number): Promise<ScreenSnapshot | undefined>;
}

/** what one search may still use */
export class SearchLimit {
  private left = MOST;
  private readonly until = Date.now() + SEARCH_MS;

  /** one more drag; false = the search is over */
  take(): boolean {
    return this.left-- > 0 && Date.now() < this.until;
  }
}

type Match = (s: ScreenSnapshot, last: boolean) => ScreenNode | undefined;
export interface Looked { node?: ScreenNode; screen: ScreenSnapshot; end: boolean; moved: number }

const height = (n: ScreenNode): number => n.bounds[3] - n.bounds[1];
/** where a drag may start, from the list's edge: the first line that crosses from one server to another */
const EDGES = [0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75, 0.8, 0.05];

const holds = (a: Bounds, b: Bounds): boolean => a[0] <= b[0] && a[1] <= b[1] && a[2] >= b[2] && a[3] >= b[3];
const touches = (a: Bounds, b: Bounds): boolean => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const placed = (s: ScreenSnapshot, area: Bounds): string => s.nodes.filter((n) => touches(n.bounds, area)).map((n) => `${n.id}|${n.desc}|${n.text}|${n.bounds}`).join('\n');

/** the part of the screen the servers stand in; undefined = side by side, or the phone says they stand in nothing that scrolls */
export function serverArea(s: ScreenSnapshot, rows: ScreenNode[]): Bounds | undefined {
  if (!rows.some((a) => rows.some((b) => b.bounds[1] >= a.bounds[3]))) return undefined;
  const at = (i: 0 | 1 | 2 | 3): number[] => rows.map((r) => r.bounds[i]);
  const all: Bounds = [Math.min(...at(0)), Math.min(...at(1)), Math.max(...at(2)), Math.max(...at(3))];
  const lists = s.nodes.filter((n) => n.scrollable);
  return lists.length && !lists.some((n) => holds(n.bounds, all)) ? undefined : all;
}

/** a server shown whole (at the list's end as it is) */
export const whole = (n: ScreenNode | undefined, rows: ScreenNode[], last: boolean): ScreenNode | undefined =>
  n && (last || height(n) >= WHOLE * Math.max(...rows.map(height))) ? n : undefined;

/** one slow drag inside the list; false = the search is over, or the drag would press a server or start in the status bar */
async function drag(on: ScreenSnapshot, area: Bounds, down: boolean, share: number, hands: ListHands, limit: SearchLimit, element?: string): Promise<boolean> {
  const tall = area[3] - area[1], x = Math.round((area[0] + area[2]) / 2), bar = down ? 0 : STATUS_BAR * Math.max(...on.nodes.map((n) => n.bounds[3]));
  const lines = EDGES.filter((edge) => edge + share < 0.96).map((edge) => Math.round(down ? area[3] - tall * edge : area[1] + tall * edge)).map((from) => [from, Math.round(from + (down ? -1 : 1) * tall * share)]);
  const pressed = (n: ScreenNode, line: number[]): boolean => n.checkable && holds(n.bounds, [x, Math.min(...line), x, Math.max(...line) + 1]); // a box ends where the next one starts
  const line = lines.find((l) => l[0] >= bar && !on.nodes.some((n) => pressed(n, l)));
  if (!line || !limit.take()) return false;
  await hands.drag([x, line[0]], [x, line[1]], Math.max(700, Math.round(tall * share * 3)), element);
  return true;
}

/** how a look goes: element = the words of its step; full = its first long drags (toward the top the rest are short: a pull there may load the list again) */
export interface LookWay { limit: SearchLimit; element?: string; full?: number }

/** the list moved one way until match answers a server, or it moves no further */
export async function lookThrough(start: ScreenSnapshot, area: Bounds, down: boolean, match: Match, hands: ListHands, way: LookWay): Promise<Looked> {
  const gentle = Math.max(0.15, Math.min(0.3, 300 / (area[3] - area[1]))), full = way.full ?? (down ? Infinity : 0);
  let screen = start;
  for (let moved = 0; ; moved++) {
    const before = placed(screen, area);
    if (!await drag(screen, area, down, moved < full ? SHARE : gentle, hands, way.limit, moved ? undefined : way.element)) return { screen, end: false, moved };
    screen = await stillScreen(hands, area, screen);
    const end = placed(screen, area) === before;
    const node = match(screen, end);
    if (node || end) return { node, screen, end, moved: moved + (end ? 0 : 1) };
  }
}

/** the whole list: down to its end, then up to its top; end = both ends were seen, moved = how far down the server stands */
export async function bothWays(start: ScreenSnapshot, area: Bounds, match: Match, hands: ListHands, way: LookWay): Promise<Looked> {
  const down = await lookThrough(start, area, true, match, hands, way);
  if (down.node) return down;
  for (let i = 1; i < down.moved; i++) await drag(down.screen, area, false, SHARE, hands, way.limit); // seen on the way down: not read again
  const up = await lookThrough(down.screen, area, false, match, hands, { limit: way.limit });
  return { ...up, end: down.end && up.end, moved: 0 };
}

/** the screen once two looks in a row are the same */
async function stillScreen(hands: ListHands, area: Bounds, before: ScreenSnapshot): Promise<ScreenSnapshot> {
  let last = before, seen = '';
  await hands.lookUntil((s) => { const now = placed(s, area), same = now === seen; seen = now; last = s; return same; }, SETTLE_SECONDS);
  return last;
}
