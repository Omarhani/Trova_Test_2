import { ConsoleMessage, Page, Request } from '@playwright/test';
import { clockOf, dated, noteAnswer } from '../records/createdBefore';
import { seenAnswer } from '../records/seenAnswer';
import { makesRecord } from '../report/apiStep';
import { emit } from '../report/liveEvents';
import { maskLogText } from '../report/logMask';
import { CallFacts, callEvent, openEvent, wantedCall } from '../report/networkEvents';
import { savedAnswers } from '../report/savedAnswers';
import { leftRecord } from '../run/leftRecord';
import { pageMessageOf } from './pageMessages';
import { signOutSigns } from './signin/signOutSigns';

const watched = new WeakSet<Page>();
/** monitoring, told by its address; any other call that is left out of Network may be a save (Firestore, an app's own /assets/) */
const MONITORS = /analytics|tagmanager|doubleclick|gstatic|recaptcha|clarity\.ms|hotjar|lr-ingest|logrocket|mixpanel|\/rum\//i;
const LEVEL: Record<string, string> = { error: 'error', warning: 'warning', info: 'info' };

/** a console line for the run screen: level error / warning / info / log, the text on one line, at most 1000 */
function consoleLine(level: string, text: string): void {
  if (pageMessageOf(text) !== undefined) return; // a message the page showed - told by pageMessages, not a console line
  const line = text.replace(/[\r\n]+/g, ' ');
  emit('console', { level, text: maskLogText(line.slice(0, 1000)) + (line.length <= 1000 ? '' : '...') });
}

/** what the browser saw of one call; its bodies only for JSON or text answers */
async function factsOf(request: Request, sent: number, error = ''): Promise<CallFacts> {
  const response = error ? null : await request.response().catch(() => null);
  const mime = response?.headers()['content-type'] ?? '';
  const isPage = request.resourceType() === 'document';
  const text = response && !isPage && (mime.includes('json') || mime.startsWith('text/')) ? await response.text().catch(() => undefined) : undefined;
  const timing = request.timing();
  const body = isPage ? undefined : request.postData() ?? undefined, status = response?.status() ?? 0;
  savedAnswers.answered(request, { status, body, answer: text, error, to: response?.headers().location,
    unread: Boolean(mime) && text === undefined && status !== 204 && response?.headers()['content-length'] !== '0' });
  const ms = timing.responseEnd > 0 ? timing.responseEnd : Date.now() - sent;
  return dated<CallFacts>({ method: request.method(), url: request.url(), sent, status, ms,
    request: body, response: text, error }, response?.headers().date);
}

/** tells the block's book which call the app took (a project's own older leftRecord.ts does not ask for it), and if the page's add gave an older record */
function tookCall(c: CallFacts): void {
  (leftRecord as { called?(method: string, url: string, status: number): void }).called?.(c.method, c.url, c.status);
  if (c.status < 200 || c.status >= 300 || !c.response) return;
  const post = c.method === 'POST', makes = makesRecord(c.method, c.url);
  if (post && makes) noteAnswer(c, c.url, c.request ?? '', c.response, false);
  seenAnswer(c, c.url, c.request ?? '', c.response, post && !makes);
}

/** a service worker or a shared worker of the page's app lives in the browser: it can send a save and the page never sees it */
async function workerOf(page: Page): Promise<boolean> {
  try {
    const own = new Set(page.frames().map((f) => new URL(f.url()).origin));
    const browser = await page.context().browser()!.newBrowserCDPSession();
    const { targetInfos } = await browser.send('Target.getTargets').finally(() => browser.detach());
    return targetInfos.some((t) => /^(?:service|shared)_worker$/.test(t.type) && own.has(new URL(t.url).origin));
  } catch {
    return true; // Firefox and Safari do not tell
  }
}

/**
 * The run screen's Network and Problems for a web page:
 * each of the page's own calls and page loads ("call" / "open", addresses and bodies masked, never a cookie or an auth
 * header), every console line with its level and the page's own errors ("console"). Watches a page once. An answer
 * that says the sign-in ran out is noted for the step guard (signOutSigns).
 */
export function watchNetwork(page: Page): void {
  savedAnswers.worker = () => workerOf(page);
  if (watched.has(page)) return;
  watched.add(page);
  savedAnswers.pageLoaded(false);
  const sentAt = new WeakMap<Request, number>();
  page.on('request', (r) => {
    if (!wantedCall(r.resourceType(), r.url(), r.method())) {
      if (/^(?:xhr|fetch)$/.test(r.resourceType()) && !/^(?:GET|HEAD|OPTIONS)$/i.test(r.method()) && !MONITORS.test(r.url())) savedAnswers.hidden();
      return;
    }
    sentAt.set(r, Date.now());
    const body = r.postData() ?? undefined;
    savedAnswers.sent(r, r.method(), r.url(), r.resourceType() === 'document', body, body === undefined && /multipart|octet-stream/i.test(r.headers()['content-type'] ?? ''));
  });
  page.on('domcontentloaded', () => savedAnswers.pageLoaded(true));
  page.on('popup', () => savedAnswers.hidden());
  page.on('websocket', (live) => live.on('framesent', ({ payload }) => savedAnswers.channel(String(payload))));
  const done = (r: Request, error = ''): void => {
    const sent = sentAt.get(r);
    if (sent === undefined) return;
    sentAt.delete(r);
    void factsOf(r, sent, error).then((c) => (signOutSigns.note(c.status, c.response), tookCall(c), c)).then((c) => emit(r.resourceType() === 'document' ? 'open' : 'call', r.resourceType() === 'document' ? openEvent(c) : { ...callEvent(c), ...clockOf(c) }), () => undefined);
  };
  page.on('requestfinished', (r) => done(r));
  page.on('requestfailed', (r) => done(r, r.failure()?.errorText ?? 'no answer'));
  page.on('console', (m: ConsoleMessage) => consoleLine(LEVEL[m.type()] ?? 'log', m.text()));
  page.on('pageerror', (e) => consoleLine('error', e.message));
}
