import { readLocator } from './phoneLocator';
import { ScreenNode, ScreenSnapshot } from './screenSnapshot';

/**
 * phone automation heals a renamed control by a rule in code:
 * only a tap found by its own id, whose new label keeps the learned words whole, with no risky word (English and
 * Arabic), the only control on the screen that keeps them, at most 2 heals per case. Anything else taps nothing: Failed
 * with Expected / Actual. A label in the app's other language, a words locator or a field is left as it was.
 */
export const WARNING = 'Label changed - update the step, or is it a bug?';
export const MAX_HEALS = 2;
const RISKY = ['delete', 'cancel', 'draft', 'all', 'reject', 'حذف', 'إلغاء', 'مسودة', 'الكل', 'رفض'];
const BY_ID = /^\/\/\*\[@resource-id=(['"])[^'"]+\1\]$/;
const LOCATOR = /^[/(]|@|\/\/|:id\//;

export interface Healed { from: string; to: string; warning: string }

const words = (s: string): string[] => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean);
const nameOf = (n: ScreenNode): string => (n.desc || n.text).trim();
const risky = (s: string): boolean => words(s).some((w) => RISKY.includes(w));

/** the old label's words stand whole, in order, inside the new label */
export function keeps(was: string, now: string): boolean {
  const o = words(was), n = words(now);
  for (let i = 0; o.length && i + o.length <= n.length; i += 1) if (o.every((w, k) => n[i + k] === w)) return true;
  return false;
}

/** before a tap: undefined = tap as written; Healed = tap with the warning; throws = Failed, nothing tapped */
export function labelHeal(s: ScreenSnapshot, selector: string, was: string, heals: number): Healed | undefined {
  if (!BY_ID.test(selector) || !was.trim() || LOCATOR.test(was) || selector.includes(`'${was}'`) || selector.includes(`"${was}"`)) return undefined; // no learned words: the name is the id
  const node = s.nodes.find(readLocator(selector));
  const now = node ? nameOf(node) : '';
  if (!now || words(now).join(' ') === words(was).join(' ') || !(keeps(was, now) || risky(now))) return undefined;
  const failed = (why: string) => new Error(`Expected: Button "${was}" / Actual: Button "${now}" - ${why}`);
  if (risky(was) || risky(now)) throw failed(`Not healed: the meaning changed. Trova did not tap "${now}".`);
  if (heals >= MAX_HEALS) throw failed('The screen changed a lot - walk it?');
  if (s.nodes.filter((n) => keeps(was, nameOf(n))).length !== 1) throw failed('Trova could not be sure which control the step means.');
  return { from: was, to: now, warning: `${WARNING} "${was}" is now "${now}".` };
}
