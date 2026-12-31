/** Playwright puts tags after a test's name and after each group's title ("Employees @grp Add a new employee @smoke") */
const TAG = '(?:\\s+@\\S+)*';

/** a test the suite names, in its spec file; groups = the spec's group titles, undefined when they are not known */
export interface NamedTest {
  spec: string;
  name: string;
  groups: string[] | undefined;
}

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** a name or group title, word by word: a tag may stand at any gap */
function words(text: string): string {
  return text.trim().split(/\s+/).map(escape).join(`${TAG}\\s+`);
}

/** the filter that picks exactly the named tests out of Playwright's "<block> <file> <groups> <name> <tags>" title */
export function nameFilter(tests: NamedTest[]): RegExp | undefined {
  return tests.length ? new RegExp(`(${tests.map(starts).join('|')})${TAG}$`) : undefined;
}

/** the name starts right after its file or one of its file's groups; unknown groups and a spec pattern keep the loose start */
function starts(t: NamedTest): string {
  const file = t.spec.split(/[\\/]/).pop() ?? '';
  if (t.groups === undefined || /[*?[{]/.test(t.spec)) return `(^|\\s)${words(t.name)}`;
  const groups = t.groups.length ? `(?:\\s+(?:${t.groups.map(words).join('|')})${TAG})*` : '';
  return `(^|[\\\\/\\s])${escape(file)}${groups}\\s+${words(t.name)}`;
}

/** a spec's group titles (test.describe('x', ...)); undefined when its tests are written in another file or a title is made by code */
export function groupTitles(text: string): string[] | undefined {
  if (!/\btest(\.\w+)?\s*\(\s*['"`]/.test(text)) return undefined;
  const calls = [...text.matchAll(/\bdescribe((?:\.\w+)*)\s*\(\s*(?:(['"`])((?:(?!\2)[^\\]|\\.)*)\2)?/g)].filter((m) => !m[1].endsWith('.configure'));
  const titles = calls.map((m) => (m[2] ? m[3].replace(/\\(.)/g, '$1') : undefined));
  return titles.some((t) => t === undefined || t.includes('${')) ? undefined : [...new Set(titles as string[])];
}

/** a title without its tags */
export function withoutTags(title: string): string {
  return title.replace(/\s+@\S+/g, '');
}
