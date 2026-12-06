import { SetUpProblem } from '../report/failureKind';

/** the package part of an Android resource id ("com.app:id/") */
export const ID_PACKAGE = /^.*:id\//;

/** a step whose element this cannot read is our own step, in plain words (never its XPath);: no "Not checked" */
const UNREADABLE = 'The test needs an update - the app looks fine: the test names a button or field in a way Trova cannot find on the phone screen';

/** what a phone locator can ask of one element of the screen */
export interface LocatedNode {
  id: string;
  desc: string;
  text: string;
  tip: string;
}

type Field = keyof LocatedNode;
type How = 'is' | 'has' | 'starts';
interface WordTest { field: Field; how: How; value: string }

const ATTRS: [string, Field][] = [['resource-id', 'id'], ['content-desc', 'desc'], ['text', 'text'], ['tooltip-text', 'tip']];
const VALUE = `(?:'([^']*)'|"([^"]*)")`;
const FORMS: [How, (attr: string) => string][] = [
  ['is', (a) => `(?<![\\w-])@${a}\\s*=\\s*${VALUE}`],
  ['has', (a) => `contains\\(\\s*@${a}\\s*,\\s*${VALUE}\\s*\\)`],
  ['starts', (a) => `starts-with\\(\\s*@${a}\\s*,\\s*${VALUE}\\s*\\)`],
];

/**
 * KAN-135: a phone locator as the screen reader asks it - the resource id (with or without its package), the
 * description, the text and the tooltip, each equal, contained or at the start, joined by "or"; an accessibility id
 * ("~Save", AppiumBy.accessibilityId) is the description. So the locators Trova learned on a phone (AppiumBy.id,
 * accessibilityId, //*[@text='a' or @content-desc='b']) work as they are. A locator with none of these fails, never guessed.
 */
export function readLocator(selector: string): (n: LocatedNode) => boolean {
  const tests = wordTests(selector);
  if (!tests.length) throw new SetUpProblem(UNREADABLE);
  return (n) => tests.some((t) => holds(n[t.field], t));
}

function wordTests(selector: string): WordTest[] {
  if (selector.startsWith('~')) return [{ field: 'desc', how: 'is', value: selector.slice(1) }];
  const out: WordTest[] = [];
  for (const [attr, field] of ATTRS) {
    for (const [how, form] of FORMS) {
      for (const m of selector.matchAll(new RegExp(form(attr), 'g'))) {
        const value = m[1] ?? m[2] ?? '';
        if (how !== 'is' && !value) continue; // an empty "contains" would match everything
        out.push({ field, how, value: field === 'id' ? value.replace(ID_PACKAGE, '') : value });
      }
    }
  }
  return out;
}

function holds(seen: string, t: WordTest): boolean {
  if (t.how === 'is') return seen === t.value;
  return t.how === 'has' ? seen.includes(t.value) : seen.startsWith(t.value);
}
