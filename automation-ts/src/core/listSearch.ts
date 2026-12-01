/** what a list shows once a value was searched in it: its results, no result, or a list that never changed */
export type ListResult = { found: string[] } | { why: 'no result' | 'the list did not change after the search' };

/** a row a list shows instead of an option */
const NOT_AN_OPTION = /^(?:[-\s—]*$|loading\b|searching\b|no\s+(?:data|options?|results?|items?|match(?:es)?)\b|not?\s+(?:found|thing found)\b|جاري|لا\s+(?:يوجد|توجد))/i;
/** an empty list this long after the search is "no result" (a list empties while its answer loads) */
const EMPTY_MS = 3000;
/** an app that waits for the typing to end has asked by then: no list is taken as the answer sooner */
const ANSWER_MS = 2000;
/** a list is calm once it stays the same this long */
export const CALM_MS = 600;
/** the longest wait for an app that still asks */
const BUSY_MS = 20000;
/** words of a row a list keeps for every search, as plain() leaves them */
const END = "(?![\\p{L}\\p{N}.'’-])";
const ADDS = new RegExp(`^(?:\\+(?!\\d)|(?:add|create|اضافه|اضف|انشاء)${END})`, 'u');
const NEW = new RegExp(`^(?:new|جديده?)${END}`, 'u');
const EVERY = new RegExp(`^(?:select\\s+all|all|any|everything|everyone|none|no|without|unassigned|not\\s+assigned|الكل|جميع|كل|بدون|بلا|لا|غير\\s+(?:معينه?|محدده?|مسنده?))${END}`, 'u');
/** all / without + one word with "ال": a kept row of any list, at its edge and not holding the searched value */
const ALL_OF = /^(?:كل|جميع|بدون)\s+ال\p{L}{2,}$/u;
const SMALL = new Set(['add', 'create', 'new', 'a', 'an', 'the', 'another', 'of', 'جديد', 'جديده']);

export interface ListClock {
  now(): number;
  pause(ms: number): Promise<void>;
  /** the app still works on its answer; left out = not known */
  busy?(): boolean;
}

/** a list's own text with single spaces */
export const oneLine = (text: string): string => text.replace(/\s+/g, ' ').trim();

export const realOption = (text: string): boolean => !NOT_AN_OPTION.test(oneLine(text));

const same = (a: string[], b: string[]): boolean => a.length === b.length && a.every((x, i) => x === b[i]);

/** one form of a text: lower case, the Arabic letters writers mix up read as one, no vowel marks, Arabic digits as 0-9 */
const plain = (t: string): string => oneLine(t.normalize('NFKC').replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF\u064B-\u065F\u0670\u0640]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
  .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))).toLowerCase();
const wordsOf = (t: string): string[] => plain(t).split(/[^\p{L}\p{N}]+/u).filter(Boolean).map((w) => w.replace(/^ال(?=\p{L}{2})/u, ''));
const keptStart = (t: string): string => (EVERY.exec(t) ?? ADDS.exec(t) ?? NEW.exec(t) ?? [''])[0];

/** a word and what it may be the plural of */
const ones = (w: string): string[] => [w, ...(/..ies$/.test(w) ? [w.slice(0, -3) + 'y'] : []),
  ...(/.(?:s|x|z|ch|sh)es$/.test(w) ? [w.slice(0, -2)] : []), ...(/..[^s]s$/.test(w) ? [w.slice(0, -1)] : [])];

/** the longer word is the shorter one with one letter more inside it: a doubled one, or a vowel between two consonants */
function oneMore(a: string, b: string): boolean {
  const [x, y] = a.length <= b.length ? [a, b] : [b, a];
  if (y.length !== x.length + 1 || x.length < 6 || /\d/.test(y)) return false;
  return [...y].some((c, i) => i > 0 && i < y.length - 1 && y.slice(0, i) + y.slice(i + 1) === x
    && (c === y[i - 1] || /[b-df-hj-np-tv-z][aeiou][b-df-hj-np-tv-z]/.test(y.slice(i - 1, i + 2))));
}

/** the same word but for a spelling slip or a plural */
const nearWord = (a: string, b: string): boolean => ones(a).some((x) => ones(b).some((y) => x === y || oneMore(x, y)));

/** the row stood at the list's start or end before the search, with only such rows beyond it */
function atEdge(t: string, before: string[]): boolean {
  const i = before.indexOf(t);
  return i >= 0 && (before.slice(0, i).every(keptStart) || before.slice(i + 1).every(keptStart));
}

/** a result, a row the list keeps for every search (only the list's own name after all / no / add), or not clear */
function rowKind(row: string, shown: string[], searched: string, element: string): 'result' | 'kept' | 'unclear' {
  const t = plain(row), value = plain(searched), before = shown.map(plain);
  const start = keptStart(t);
  if (!start || t === value) return 'result';
  const own = wordsOf(element);
  const rest = wordsOf(t.slice(start.length)).filter((w) => !SMALL.has(w) && !own.some((o) => nearWord(w, o)));
  if (rest.length === 0 || (ALL_OF.test(t) && !t.includes(value) && atEdge(t, before))) return 'kept';
  const there = before.includes(t);
  const adds = ADDS.test(t);
  if ((adds || NEW.test(t)) && !there && rest.join(' ') === wordsOf(value).join(' ')) return adds || /["'“«:]/.test(t) ? 'kept' : 'unclear';
  if (NEW.test(t)) return 'result';
  if (adds) return there && !atEdge(t, before) ? 'result' : 'unclear';
  return !t.includes(value) && atEdge(t, before) ? 'unclear' : 'result';
}

/** the first of the found rows that answers the search, never a row the list keeps; not clear = failed, the next row is never taken */
export function firstResult(found: string[], before: string[], value: string, element: string): string | undefined {
  for (const t of found) {
    const kind = rowKind(t, before, value, element);
    if (kind === 'result') return t;
    if (kind === 'unclear') throw listFailed(`the first row is a result of ${value}`, `the first row is "${t}", which the list may always show`);
  }
  return undefined;
}

/** reads the list until it is another one than before the search, with the app done asking and the list calm; never a fixed sleep */
export async function afterSearch(before: string[], read: () => Promise<string[]>, seconds: number, clock: ListClock): Promise<ListResult> {
  const from = clock.now();
  const until = from + Math.max(seconds * 1000, ANSWER_MS + CALM_MS);
  let last: string[] | undefined;
  let calmFrom = from;
  let emptyFrom: number | undefined;
  for (;;) {
    const now = await read();
    const busy = clock.busy?.() ?? false;
    const at = clock.now();
    if (busy || !last || !same(now, last)) calmFrom = at;
    emptyFrom = now.length === 0 && !busy ? emptyFrom ?? at : undefined;
    const over = at >= (busy ? Math.max(until, from + BUSY_MS) : until);
    if (now.length === 0 && ((emptyFrom !== undefined && at - emptyFrom >= EMPTY_MS) || over)) return { why: 'no result' };
    const changed = now.length > 0 && !same(now, before);
    if (changed && ((at - calmFrom >= CALM_MS && at - from >= ANSWER_MS) || over)) return { found: now };
    if (over) return { why: 'the list did not change after the search' };
    last = now;
    await clock.pause(200);
  }
}

/** the words of a list choice that could not be made */
export const listFailed = (expected: string, actual: string): Error => new Error(`Expected: ${expected}. Actual: ${actual}`);

/** the options seen, the first three by name */
export function seenWords(seen: string[]): string {
  if (seen.length === 0) return 'the list shows no option';
  const more = seen.length - 3;
  return `not in the list. Seen: ${seen.slice(0, 3).join(', ')}${more > 0 ? ` and ${more} more` : ''}`;
}
