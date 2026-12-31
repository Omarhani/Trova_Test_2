import { Page } from '@playwright/test';
import { waitFor } from '../../core/dynamicWait';
import { emit } from '../../report/liveEvents';
import { asObject, asText, Json, section, runData, byName } from '../../run/runDataFile';
import { SavedSignIn } from '../../signin/savedSignIn';
import { NAMED } from './languageCall';
import { guardLanguage, hearLanguage, LanguageGuard, leaveGuard } from './languageGuard';
import { LanguageNote } from './roundLanguage';

/** the note of the app itself, beside those of its logins */
export const APP = '';

/** the app's two languages ("en,ar") on a proof run: its round in a new browser is in the other one, when that browser alone keeps the language */
export const LANGUAGES = 'trova.newLanguage';

/** the letters of each language */
export const LETTERS: Readonly<Record<string, RegExp>> = {
  ar: /\p{Script=Arabic}/gu, en: /\p{Script=Latin}/gu, he: /\p{Script=Hebrew}/gu, ru: /\p{Script=Cyrillic}/gu, el: /\p{Script=Greek}/gu,
  ja: /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/gu, zh: /\p{Script=Han}/gu, ko: /\p{Script=Hangul}/gu,
  th: /\p{Script=Thai}/gu, hi: /\p{Script=Devanagari}/gu,
};

const codesOf = (two: string | undefined): string[] => (two ?? '').split(',').map((c) => c.trim()).filter((c) => LETTERS[c]);

/** what puts the app into the other language: the values to change in the run's saved sign-in */
export interface LanguageSwitch {
  from: string;
  to: string;
  local: Record<string, string>;
  session: Record<string, string>;
}

/**
 * The switch, only when it touches no account: the sign-in page wrote the language into the browser before anybody signed in
 * (pageSettings) and it is still that value for the signed-in person. Any doubt = undefined: a language the account or the
 * tester's own browser values set, more than two languages, a value that is not simply one of the two.
 */
export function languageSwitch(two: string | undefined, pageSettings: Json[], own: Json[], saved: SavedSignIn): LanguageSwitch | undefined {
  const codes = codesOf(two);
  const keys = pageSettings.map(asObject).filter((e) => e.ifMissing === true && NAMED.test(asText(e.key)));
  if (new Set(codes).size !== 2 || !keys.length || own.some((o) => NAMED.test(asText(asObject(o).name)))) return undefined;
  const now = { localStorage: localOf(saved), sessionStorage: saved.sessionStorage };
  const out = { local: {} as Record<string, string>, session: {} as Record<string, string> };
  let from: string | undefined;
  for (const e of keys) {
    const place = asText(e.place) || 'localStorage', key = asText(e.key), value = asText(e.value);
    if (place !== 'localStorage' && place !== 'sessionStorage' || now[place][key] !== value) return undefined;
    const code = codes.find((c) => value === c || value === JSON.stringify(c));
    if (!code || from && from !== code) return undefined;
    from = code;
    (place === 'localStorage' ? out.local : out.session)[key] = value.replace(code, codes.find((c) => c !== code) as string);
  }
  return { from: from as string, to: codes.find((c) => c !== from) as string, ...out };
}

/** the saved sign-in with the language changed; the saved one stays as it is */
export function inOther(saved: SavedSignIn, s: LanguageSwitch): SavedSignIn {
  const origins = saved.storage.origins.map((o) => (o.origin === saved.origin
    ? { ...o, localStorage: o.localStorage.map((x) => ({ ...x, value: s.local[x.name] ?? x.value })) } : o));
  return { ...saved, storage: { ...saved.storage, origins }, sessionStorage: { ...saved.sessionStorage, ...s.session } };
}

/**
 * true: most letters of the page's menus, buttons and titles are of that language, and at least half of the words the first
 * rounds saw there are gone. An app that stayed in its first language but lists names in the other one keeps its own words.
 */
export function shownIn(now: string[], first: string[], to: string, from: string): boolean {
  const count = (code: string): number => now.join(' ').match(LETTERS[code])?.length ?? 0;
  const own = first.filter((w) => w.match(LETTERS[from]));
  return count(to) > count(from) && own.length > 0 && own.filter((w) => now.includes(w)).length * 2 <= own.length;
}

const WORDS = `() => [...new Set([...document.querySelectorAll('nav, a, button, label, th, h1, h2, h3, [role="menuitem"], [role="tab"]')]
  .flatMap((e) => (e.innerText || '').split('\\n')).map((w) => w.trim()).filter((w) => w && w.length <= 80))].slice(0, 400)`;

/** the page's menus, buttons and titles now, each once */
export const pageWords = async (page: Page): Promise<string[]> => await page.evaluate(`(${WORDS})()`) as string[];

const pageShows = async (page: Page, first: string[], s: LanguageSwitch, maxMs: number): Promise<boolean> =>
  (await waitFor(async () => shownIn(await pageWords(page), first, s.to, s.from), { maxMs })) === true;

/** what the round needs from the run, given so that a check can give its own */
export interface LanguageWays {
  saved(login: string): SavedSignIn | undefined;
  held(): string;
  hold(login: string): void;
  forget(): void;
  put(saved: SavedSignIn): Promise<void>;
  /** the app opened and seen signed in: null, else why not */
  prove(): Promise<string | null>;
  settings(login: string): Json[];
  own(): Json[];
  note(login: string): LanguageNote;
  keep(login: string, more: LanguageNote): void;
}

/** the login's page settings and the tester's own browser values, from the run's file */
export function pageSettingsOf(login: string): Json[] {
  const browser = asObject(byName(section('signInApi'), login)).browser;
  return Array.isArray(browser) ? browser : [];
}
export const ownBrowserValues = (): Json[] => { const all = runData().storage; return Array.isArray(all) ? all : []; };

/**
 * a round before the new browser: its page's words are kept once, so the other language is only said when they changed. From
 * then on the run listens: a case that saves a language in any way = the round in the new browser is an ordinary one for this login.
 */
export async function openInFirst(page: Page, login: string, two: string, w: Pick<LanguageWays, 'note' | 'keep'>, open: () => Promise<void>): Promise<void> {
  const codes = codesOf(two);
  const ordinary = (): void => { if (w.note(login).now !== '') w.keep(login, { now: '' }); };
  await hearLanguage(page, codes, undefined).catch(ordinary); // a sign-in is made in these rounds only; nobody can listen = no other language
  await open();
  await hearLanguage(page, codes, ordinary);
  if (!w.note(login).words) w.keep(login, { words: await pageWords(page).catch(() => []) });
}

/**
 * The page opened for a case of the round in a new browser, in the app's other language. The first case of a login puts its
 * saved sign-in in with the language changed and looks; the app does not show it, or saves a language while it opens = this case
 * and every later one of the login opens as in every other round. A language saved later in a case is stopped and that case
 * could not be checked (stopped in the note); the ones after it open as always. open = the usual way, which never signs in here;
 * seen = the app was opened and proved a moment ago, so that is not done twice.
 */
export async function openInOther(page: Page, login: string, two: string | undefined, w: LanguageWays, open: (seen: boolean) => Promise<void>): Promise<void> {
  const saved = w.saved(login), note = w.note(login), words = note.words ?? [];
  const s = saved && note.now !== '' && (note.now || w.note(APP).now !== '') && words.length ? languageSwitch(two, w.settings(login), w.own(), saved) : undefined;
  if (!saved || !s) {
    await leaveGuard(page);
    return open(false);
  }
  const usual = (): void => { w.keep(login, { now: '' }); w.forget(); };
  const guard = await guardLanguage(page, [s.from, s.to]).catch(() => undefined); // no guard = no other language
  const first = note.now === undefined;
  if (!guard || first && !(await changed(page, saved, s, words, w, guard).catch(() => false))) {
    await guard?.stop();
    usual();
    w.keep(APP, { now: '' }); // an app that did not show it once is not opened again for the next login
    return open(false);
  }
  guard.language = undefined;
  if (first) w.keep(login, { now: s.to });
  else if (w.held() !== login) await w.put(inOther(saved, s));
  w.hold(login);
  guard.opened(() => {
    if (w.note(login).now === '') return; // told already: a connection the app opens again is not the next case's
    usual();
    w.keep(login, { stopped: true });
    emit('language', { code: '' });
  });
  await open(first);
  if (!w.note(login).now) return;
  if (first || await pageShows(page, words, s, 1000)) guard.language = s.to;
  emit('language', { code: guard.language ?? '' }); // each case says it, so a red one names its language
}

/** the app opened in the other language: seen signed in, its words changed, and nothing about a language sent to its server */
async function changed(page: Page, saved: SavedSignIn, s: LanguageSwitch, words: string[], w: LanguageWays, guard: LanguageGuard): Promise<boolean> {
  await w.put(inOther(saved, s));
  if (await w.prove() || guard.seen() || !(await pageShows(page, words, s, 1000))) return false;
  // an app that sends its calls from a background worker of its own cannot be watched
  return !(await page.evaluate(() => !!navigator.serviceWorker?.controller).catch(() => true)) && !guard.seen();
}

const localOf = (saved: SavedSignIn): Record<string, string> =>
  Object.fromEntries((saved.storage.origins.find((o) => o.origin === saved.origin)?.localStorage ?? []).map((x) => [x.name, x.value]));
