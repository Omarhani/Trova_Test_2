import { Bounds } from '../core/checkTap';
import { FieldState } from '../core/fieldKeys';
import { oneLine } from '../core/plainWords';
import { elements } from './pageTree';
import { readLocator } from './phoneLocator';

/** one element of the screen as the phone's page tree gives it */
export interface ScreenNode {
  id: string;
  desc: string;
  text: string;
  cls: string;
  checkable: boolean;
  checked: boolean;
  bounds: Bounds;
  /** the tooltip: an arrow with no description has only this ("Next month") */
  tip: string;
  /** a password box: its text is never read */
  password: boolean;
  /** the grey words an empty box shows (an emptied box may show them as its text) */
  hint?: string;
  /** the element scrolls (a list) - pull to refresh drags the list, never a row's own box */
  scrollable?: boolean;
  /** the app that shows it - the phone's notification list is com.android.systemui */
  pkg?: string;
}

/**
 * The phone screen read ONCE (one page tree, about 0.2 s) and asked in memory: is an element
 * there, where is its middle, which boxes are ticked.
 * A locator is read by the ids, descriptions and texts it names (phoneLocator); a locator this cannot read fails, never guessed.
 */
export class ScreenSnapshot {
  private constructor(readonly nodes: ScreenNode[]) {}

  static of(xml: string): ScreenSnapshot {
    const nodes: ScreenNode[] = [];
    for (const get of elements(xml)) {
      const b = (get('bounds').match(/-?\d+/g) ?? []).map(Number);
      nodes.push({ id: get('resource-id').replace(/^.*:id\//, ''), desc: get('content-desc'), text: get('text'), cls: get('class'),
                   checkable: get('checkable') === 'true', checked: get('checked') === 'true', tip: get('tooltip-text'), password: get('password') === 'true', hint: get('hint'), scrollable: get('scrollable') === 'true', pkg: get('package'),
                   bounds: [b[0] ?? 0, b[1] ?? 0, b[2] ?? 0, b[3] ?? 0] });
    }
    return new ScreenSnapshot(nodes);
  }

  has(selector: string): boolean {
    return this.find(selector) !== undefined;
  }

  /** the element's middle (where a finger taps), with text the match that shows it; undefined when it is not on the screen */
  middle(selector: string, text?: string): [number, number] | undefined {
    const n = this.find(selector, text);
    return n ? [Math.round((n.bounds[0] + n.bounds[2]) / 2), Math.round((n.bounds[1] + n.bounds[3]) / 2)] : undefined;
  }

  /**
   * the element's box and the screen's size (phone pixels), sent with the step so the run page marks it like a web
   * step; undefined when it is not on the screen
   */
  mark(selector: string, text?: string): { b: Bounds; sw: number; sh: number } | undefined {
    const n = this.find(selector, text);
    if (!n) return undefined;
    const [sw, sh] = this.size();
    return { b: [...n.bounds] as Bounds, sw, sh };
  }

  /** the screen's width and height in phone pixels (the furthest element edges) */
  size(): [number, number] {
    return [Math.max(0, ...this.nodes.map((x) => x.bounds[2])), Math.max(0, ...this.nodes.map((x) => x.bounds[3]))];
  }

  /** the text box of a field (the element itself, or the text box inside it); undefined when it is not on the screen */
  field(selector: string): (FieldState & { hint?: string }) | undefined {
    const n = this.find(selector);
    if (!n) return undefined;
    const inside = (b: Bounds): boolean => b[0] >= n.bounds[0] && b[1] >= n.bounds[1] && b[2] <= n.bounds[2] && b[3] <= n.bounds[3];
    const box = /EditText/.test(n.cls) ? n : this.nodes.find((x) => /EditText/.test(x.cls) && inside(x.bounds));
    return box ? { text: box.text, password: box.password, hint: box.hint } : undefined;
  }

  /** the box of the list that scrolls at the element - the element itself, else the smallest scrolling element around it */
  scrollArea(selector: string): Bounds | undefined {
    const n = this.find(selector);
    if (!n) return undefined;
    const around = (b: Bounds): boolean => b[0] <= n.bounds[0] && b[1] <= n.bounds[1] && b[2] >= n.bounds[2] && b[3] >= n.bounds[3];
    const area = (b: Bounds): number => (b[2] - b[0]) * (b[3] - b[1]);
    const list = n.scrollable ? n : this.nodes.filter((x) => x.scrollable && around(x.bounds)).sort((a, b) => area(a.bounds) - area(b.bounds))[0];
    return list?.bounds;
  }

  /** the first row inside the box (its words and place); a drag that changes it scrolled the list */
  firstRow(box: Bounds): string {
    const inside = (b: Bounds): boolean => b[0] >= box[0] && b[1] >= box[1] && b[2] <= box[2] && b[3] <= box[3];
    const n = this.nodes.filter((x) => (x.text || x.desc || x.id) && inside(x.bounds)).sort((a, b) => a.bounds[1] - b.bounds[1])[0];
    return n ? `${n.text}|${n.desc}|${n.id}@${n.bounds.join(',')}` : '';
  }

  /** the switch or box's state (the element, or the switch inside it); undefined when none is on the screen */
  checked(selector: string): boolean | undefined {
    const n = this.find(selector);
    if (!n) return undefined;
    const inside = (b: Bounds): boolean => b[0] >= n.bounds[0] && b[1] >= n.bounds[1] && b[2] <= n.bounds[2] && b[3] <= n.bounds[3];
    const box = n.checkable ? n : this.nodes.find((x) => x.checkable && inside(x.bounds));
    return box ? box.checked : undefined;
  }

  /** the tickable boxes whose id starts with prefix, top to bottom */
  boxes(prefix: string): { id: string; checked: boolean; bounds: Bounds }[] {
    return this.nodes.filter((n) => n.checkable && n.id.startsWith(prefix))
      .sort((a, b) => a.bounds[1] - b.bounds[1]).map((n) => ({ id: n.id, checked: n.checked, bounds: n.bounds }));
  }

  /** the text (else the description) of every match, in the order the screen gives them */
  texts(selector: string): string[] {
    return this.nodes.filter(this.matcher(selector)).map((n) => (n.password ? '' : n.text || n.desc));
  }

  private find(selector: string, text?: string): ScreenNode | undefined {
    const match = this.matcher(selector);
    return this.nodes.find((n) => match(n) && (text === undefined || oneLine(n.text || n.desc) === text));
  }

  private matcher(selector: string): (n: ScreenNode) => boolean {
    return readLocator(selector);
  }
}

