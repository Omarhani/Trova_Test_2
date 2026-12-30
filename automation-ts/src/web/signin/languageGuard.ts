import { CDPSession, Frame, Page, Request } from '@playwright/test';
import { wantedCall } from '../../report/networkEvents';
import { FILE, namesLanguage } from './languageCall';

/** what a case says when the app wanted to save a language in the round that shows it in its other one (OtherLanguagePass reads the first words) */
export const NOT_CHECKED = 'Could not check in the other language: the app wanted to save a language here, and Trova stopped that so no account and no record is changed.'
  + ' Nothing is wrong in the app or in the test. The next 3 passes stay in the first language';

/** the watch over the account while the app is open in the other language */
export interface LanguageGuard {
  /** the app tried to save a language while it opened */
  seen(): boolean;
  /** the app is open: told() hears of such a call from now on; it is stopped too */
  opened(told: () => void): void;
  /** such a call was stopped after the app was open */
  late(): boolean;
  /** the language the app was seen in when this case opened; undefined = it was not seen in the other one */
  language?: string;
  stop(): Promise<void>;
}

interface Sent {
  url: string;
  method: string;
  headers: Record<string, string>;
}
interface Paused {
  requestId: string;
  frameId: string;
  resourceType: string;
  request: Sent & { postData?: string; hasPostData?: boolean };
}

const guards = new WeakMap<Page, LanguageGuard>();
const calls = (['XHR', 'Fetch', 'Ping', 'Document'] as const).map((resourceType) => ({ urlPattern: '*', resourceType }));

/** the app's own call: a page's form and a last note as it leaves (Ping) count too, a monitoring call never */
const own = (type: string, url: string, method: string): boolean => wantedCall(type === 'ping' ? 'fetch' : type, url, method);

/** unread = the browser gave no text for its body (a very large one, a file): nobody can say that it names no language */
const names = (type: string, r: Sent, body: string | null, unread: boolean, codes: string[]): boolean =>
  own(type, r.url, r.method) && (isFile(r.headers) ? namesLanguage(r.method, r.url, null, codes) : unread || namesLanguage(r.method, r.url, body, codes));
/** a photo, a sound, a film or a PDF sent as it is, with no form: its address may name a language, its bytes never do */
const isFile = (headers: Record<string, string>): boolean => Object.entries(headers).some(([k, v]) => /^content-type$/i.test(k) && FILE.test(v));

/** a frame of another address inside the page: its calls are not seen (monitoring is none). shortcut: a frame at another address of the same app counts too, until one is met that needs the pass */
const strange = (page: Page, url: string): boolean => /^https?:/.test(url) && new URL(url).origin !== new URL(page.url()).origin && own('document', url, 'GET');
/** a live connection of the app: nobody reads what goes over it */
const live = (url: string): boolean => own('fetch', url.replace(/^ws/i, 'http'), 'POST');

/**
 * No call of the app tells its server a language as long as this stands: such a call is stopped, never changed. Set by the
 * browser's own DevTools for calls only: the app's files stay in the browser's cache. One for each tab. A live connection, a frame
 * of another address and a second tab cannot be watched: they are stopped like such a call. The first rounds showed none of them.
 */
export async function guardLanguage(page: Page, codes: string[]): Promise<LanguageGuard> {
  const now = guards.get(page);
  if (now) return now;
  const cdp = await page.context().newCDPSession(page);
  let seen = false, late = false, stands = true, told: (() => void) | undefined;
  const stopped = (): void => {
    seen = true;
    late ||= !!told;
    told?.();
  };
  const main = (await cdp.send('Page.getFrameTree')).frameTree.frame.id;
  cdp.on('Fetch.requestPaused', ({ requestId, frameId, resourceType, request: r }: Paused) => {
    const stop = names(resourceType.toLowerCase(), r, r.postData ?? null, !!r.hasPostData && !r.postData, codes)
      || resourceType === 'Document' && frameId !== main && strange(page, r.url);
    if (stop) stopped();
    void answer(cdp, requestId, stop);
  });
  await page.routeWebSocket(/.*/, (ws) => {
    if (!stands || !live(ws.url())) return void ws.connectToServer(); // while the watch is being set it stands already
    stopped();
    void ws.close();
  });
  const tabs = await noSecondTab(page, stopped).catch((e) => { stands = false; throw e; });
  const guard: LanguageGuard = {
    seen: () => seen,
    opened: (hear) => { told = hear; },
    late: () => late,
    stop: async () => { stands = false; guards.delete(page); await tabs(); await cdp.detach().catch(() => undefined); },
  };
  await cdp.send('Fetch.enable', { patterns: calls }).catch(async (e) => { stands = false; await tabs(); throw e; }); // last: a guard that cannot be set stops nothing
  guards.set(page, guard);
  return guard;
}

/**
 * No second tab reaches the app; gives back the end of it. The page's own DevTools are told of a tab only when its first page is
 * there, and by then its form was sent and its own save too: so the whole browser is watched, and what a new tab asks for never goes out.
 */
async function noSecondTab(page: Page, asked: () => void): Promise<() => Promise<void>> {
  const all = await page.context().browser()!.newBrowserCDPSession(), tabs = new Set<string>(); // a tab's number is its main frame's too
  const end = (): Promise<void> => all.detach().catch(() => undefined);
  page.once('close', () => void end());
  all.on('Target.attachedToTarget', ({ targetInfo, waitingForDebugger }) => {
    if (!waitingForDebugger) return; // open since before
    tabs.add(targetInfo.targetId);
    asked();
    void all.send('Target.closeTarget', { targetId: targetInfo.targetId }).catch(() => undefined);
  });
  all.on('Fetch.requestPaused', ({ requestId, frameId }: Paused) => void answer(all, requestId, tabs.has(frameId)));
  try {
    await all.send('Fetch.enable', { patterns: calls });
    await all.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true, filter: [{ type: 'page' }] });
  } catch (e) {
    await end();
    throw e;
  }
  return end;
}

async function answer(cdp: CDPSession, requestId: string, stop: boolean): Promise<void> {
  const sent = stop ? cdp.send('Fetch.failRequest', { requestId, errorReason: 'Aborted' }) : cdp.send('Fetch.continueRequest', { requestId });
  await sent.catch(() => undefined); // the page was left
}

/** the tab goes on in the first language: its calls are its own again */
export const leaveGuard = async (page: Page): Promise<void> => { await guards.get(page)?.stop(); };

/** a save of this tab was stopped: what its case sees from now on is no answer of the app */
export const languageStopped = (page: Page): boolean => guards.get(page)?.late() === true;

/** the language the page is shown in, as this case saw it when it opened; undefined = the round says nothing */
export const languageOf = (page: Page): string | undefined => (languageStopped(page) ? undefined : guards.get(page)?.language);

/** unseen = the page as it is open now can tell its server a language in a way nobody hears */
interface Listener {
  told?: () => void;
  unseen: boolean;
}
const listening = new WeakMap<Page, Listener>();

/**
 * The rounds in the first language only listen: told() hears of each call that names a language; undefined = nobody listens.
 * Whether a call has a body at all is told by the browser's own DevTools, never by its headers: many apps put a content type on a read.
 * A live connection, a frame of another address or a second tab, also one that is there since the page opened, counts as such a call.
 */
export async function hearLanguage(page: Page, codes: string[], told: (() => void) | undefined): Promise<void> {
  const now = listening.get(page);
  if (now) {
    now.told = told;
    if (now.unseen) told?.();
    return;
  }
  const one: Listener = { told, unseen: false };
  listening.set(page, one);
  hearUnseen(page, one);
  page.on('request', (r: Request) => {
    if (one.told && names(r.resourceType(), { url: r.url(), method: r.method(), headers: r.headers() }, r.postData(), false, codes)) one.told();
  });
  const cdp = await page.context().newCDPSession(page);
  cdp.on('Network.requestWillBeSent', ({ requestId, type, request: r }) => {
    const kind = (type ?? '').toLowerCase();
    if (!one.told || !r.hasPostData || r.postData !== undefined || !own(kind, r.url, r.method)) return;
    void cdp.send('Network.getRequestPostData', { requestId }).then(bodyOf, () => '') // a form with a file: its fields
      .then((body) => { if (names(kind, r, body, !body, codes)) one.told?.(); });
  });
  await cdp.send('Network.enable');
}

/** a body that is not all text (a form with a photo) comes in base64 */
const bodyOf = (a: { postData: string; base64Encoded?: boolean }): string => (a.base64Encoded ? Buffer.from(a.postData, 'base64').toString('utf8') : a.postData);

/** what the page has open now is forgotten once it loads anew: a sign-in page's own frames and tabs are none of the app's */
function hearUnseen(page: Page, one: Listener): void {
  const unseen = (): void => {
    one.unseen = true;
    one.told?.();
  };
  page.on('request', (r) => { if (r.isNavigationRequest() && ofPage(r)) one.unseen = false; });
  page.on('websocket', (ws) => { if (live(ws.url())) unseen(); });
  page.on('framenavigated', (f: Frame) => { if (f !== page.mainFrame() && strange(page, f.url())) unseen(); });
  page.context().on('page', unseen);
}

/** the page itself loads, not a frame in it */
function ofPage(r: Request): boolean {
  try { return !r.frame().parentFrame(); } catch { return false; }
}
