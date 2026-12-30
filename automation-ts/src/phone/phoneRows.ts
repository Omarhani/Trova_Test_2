import { Bounds } from '../core/checkTap';
import type { RecordRow } from '../records/recordRows';
import { PhoneActions } from './phoneActions';
import { readLocator } from './phoneLocator';
import { SWIPE_MS, swipeLine, SwipeWay } from './phoneSwipe';
import { ScreenSnapshot } from './screenSnapshot';

/** a list on the phone: the list, the box of one row, and what is read inside that box */
export interface PhoneRowParts {
  list: string;
  row: string;
  name: string;
  state: string;
  number?: string;
  /** what the screen shows in place of a list without rows ("No requests") */
  empty?: string;
}

const within = (b: Bounds, box: Bounds): boolean => b[0] >= box[0] && b[1] >= box[1] && b[2] <= box[2] && b[3] <= box[3];

/** the rows of one read of the screen: name and state from inside the same row's box, never from the row below */
export function rowsOf(s: ScreenSnapshot, parts: PhoneRowParts): RecordRow[] {
  const text = (box: Bounds, selector: string): string => {
    const match = readLocator(selector);
    return s.nodes.filter((n) => match(n) && within(n.bounds, box)).map((n) => (n.text || n.desc).trim()).filter(Boolean).join(' / ');
  };
  const isRow = readLocator(parts.row);
  return s.nodes.filter(isRow).map(({ bounds: b }) => ({ name: text(b, parts.name), state: text(b, parts.state),
    ...(parts.number ? { number: text(b, parts.number) } : {}) }));
}

/** what an own older text of phoneActions.ts or screenSnapshot.ts may not have yet */
interface Newer {
  swipe?(way: SwipeWay, element: string): Promise<void>;
  pullToRefresh?(list: string, seconds: number, element: string): Promise<void>;
}
const scrolls = (s: ScreenSnapshot, list: string): boolean => (s as { scrollArea?(selector: string): Bounds | undefined }).scrollArea?.(list) !== undefined;

/** A list of records on the phone: read, pulled down to load it again, scrolled to its next rows. */
export class PhoneRows extends PhoneActions {
  #scrolled = 0; // its own: no screen of a project can hold the same name

  protected async recordRows(parts: PhoneRowParts): Promise<RecordRow[]> {
    return rowsOf(await this.look(), parts);
  }

  /**
   * scrolled back, then pulled down from its top; a list too short to scroll is pulled with one swipe down the screen. No list on
   * the screen ("No requests") is pulled the same way: it has no rows, and the caller's limit decides
   */
  protected async loadRecordsAgain(parts: PhoneRowParts, seconds: number, element: string): Promise<void> {
    for (; this.#scrolled > 0; this.#scrolled--) await this.#move('down', `Scroll ${element} back up`);
    const s = await this.lookUntil((x) => x.has(parts.list) || (parts.empty !== undefined && x.has(parts.empty)), seconds);
    const own = this as unknown as Newer;
    if (own.pullToRefresh && s?.has(parts.list) && scrolls(s, parts.list)) return own.pullToRefresh(parts.list, seconds, element);
    await this.#move('down', `Pull ${element} down to refresh`);
  }

  /** one swipe over the screen, also where the project's own older actions have none */
  async #move(way: SwipeWay, element: string): Promise<void> {
    const own = this as unknown as Newer;
    if (own.swipe && 'size' in ScreenSnapshot.prototype) return own.swipe(way, element);
    const { nodes } = await this.look();
    const [w, h] = [2, 3].map((edge) => Math.max(0, ...nodes.map((n) => n.bounds[edge])));
    await this.shell('input', 'swipe', ...swipeLine(way, w, h).map(String), String(SWIPE_MS));
  }

  /** one swipe to the next rows; false = the list did not move, this is its end */
  protected async nextRecordRows(element: string): Promise<boolean> {
    const words = async (): Promise<string> => (await this.look()).nodes.map((n) => `${n.text}|${n.desc}|${n.bounds.join()}`).join('\n');
    const before = await words();
    await this.#move('up', `Scroll ${element}`);
    this.#scrolled++;
    return (await words()) !== before;
  }
}
