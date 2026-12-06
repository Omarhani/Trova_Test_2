import { Page } from '@playwright/test';
import { readWith, within } from './pageChannel';
import { Kept, keptOf } from './signInKept';
import { READ_MS } from './signInScripts';

/**
 * KAN-252: "what the browser kept as the page left its sign-in page" was read from outside the page, after the page had
 * moved on - on a busy computer the read landed after the app wrote a theme or a language, and that write counted as a
 * kept sign-in. The page now notes, itself and at once, what it keeps each time its address changes (and as each new
 * page starts); the proof reads the note of the address it left to. Values stay in the page and come out only by the
 * platform's own channel - never printed.
 */
const SHOTS = '__trovaLeftShots';
const MOST = 30;

/** page code: note local, session storage and the page's own cookies at each change of address, from now */
const NOTE = `(() => { const w = window; if (w.${SHOTS}) return; const shots = w.${SHOTS} = [];
  const note = () => { try { shots.push({ url: location.href, local: { ...localStorage }, session: { ...sessionStorage }, cookie: document.cookie });
    if (shots.length > ${MOST}) shots.shift(); } catch (e) { /* storage closed: no note */ } };
  for (const k of ['pushState', 'replaceState']) { const was = history[k]; history[k] = function (...a) { const r = was.apply(this, a); note(); return r; }; }
  addEventListener('hashchange', note); addEventListener('popstate', note); note(); })()`;

/** page code: the notes so far */
const READ = `() => window.${SHOTS} || []`;

interface Shot { url: string; local: Record<string, string>; session: Record<string, string>; cookie: string }

/** notes from now on: in each page that starts, and in the page shown now */
export async function noteLeaving(page: Page): Promise<void> {
  await page.addInitScript(NOTE).catch(() => undefined);
  await within(page.evaluate(NOTE), READ_MS, undefined).catch(() => undefined);
}

/**
 * what the page kept as it came to `left` from `from` (the sign-in page): the first note of `left` after the last note of
 * `from` (no note of `from` = not read), with the cookies the page itself cannot write (the server's own); undefined = no note (the app is opened again)
 */
export async function keptAsItLeft(page: Page, from: string, left: string): Promise<Kept | undefined> {
  const shots = await within(readWith(page, READ), READ_MS, []) as Shot[];
  if (!Array.isArray(shots)) return undefined;
  const start = shots.map((s) => s.url).lastIndexOf(from);
  if (start < 0) return undefined; // the sign-in page was not noted: an older note could hold an old sign-in
  const shot = shots.slice(start + 1).find((s) => s.url === left);
  if (!shot) return undefined;
  const server = await within(page.context().cookies(left), READ_MS, []).catch(() => []);
  const cookies = [...cookiesOf(shot.cookie), ...server.filter((c) => c.httpOnly).map((c) => ({ name: c.name, value: c.value }))];
  return keptOf(shot.local, shot.session, cookies);
}

function cookiesOf(text: string): { name: string; value: string }[] {
  return (text || '').split(';').map((p) => p.trim()).filter(Boolean).map((p) => {
    const at = p.indexOf('=');
    return at < 0 ? { name: '', value: p } : { name: p.slice(0, at), value: p.slice(at + 1) };
  });
}
