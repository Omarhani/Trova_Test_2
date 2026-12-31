import { Shown } from './hideSecrets';
import { ownAddress, ownBody, ownScreen, ownWords } from './ownScreenCall';
import { onStandIn } from '../web/signin/standIn';

/**
 * The run screen's Network and Problems rows, as "call" / "open" events,
 * with the same masking: a token, password or verification code never leaves the
 * run - in an address, a header or a body. The headers are those of the test's own API
 * calls only, never the browser's. A run started for its own screen keeps what its server needs to
 * check the clean-up (ownScreenCall); any other console hides by hideSecrets alone.
 */

type Headers = Record<string, string | string[] | undefined>;

/** what one call was: as the browser or the API client saw it */
export interface CallFacts {
  method: string;
  url: string;
  /** when it was sent (epoch ms) */
  sent: number;
  /** HTTP status; 0 = no answer */
  status: number;
  ms: number;
  request?: string;
  response?: string;
  /** the headers of a call of the test's own API client, as sent and as answered */
  headers?: Headers;
  answered?: Headers;
  /** why it got no answer ("" = it got one) */
  error?: string;
}

const shown = new Shown('***');
/** the page's monitoring, not its work */
const NOISE = /^https?:\/\/[^/]*(google|gstatic|doubleclick|clarity\.ms|hotjar|lr-ingest|logrocket|mixpanel|eum\.)[^/]*\/.*/;
const HEADERS_MOST = 40;
const HEADER_LONGEST = 500;
const BODY_OK = 1000;
const BODY_FAILED = 4000;
/** only this much of a long body is read: what is cut off is never sent */
const BODY_READ = 4 * BODY_FAILED;

export function maskUrl(url: string): string {
  return shown.address(url ?? '');
}

export function pathOf(url: string, method?: string): string {
  const p = addressOf(url, method).replace(/^https?:\/\/[^/]+/, '');
  return p === '' ? '/' : p;
}

export function maskBody(text: string): string {
  return shown.text(text);
}

/** the server's own words: its Status flag and Message, else the first validation error, else title / detail (AppReason) */
export function serverSaid(body: string | undefined): { ss: boolean | undefined; msg: string } {
  let o: Record<string, unknown>;
  try {
    const json = JSON.parse(body ?? '') as unknown;
    if (json === null || typeof json !== 'object' || Array.isArray(json)) return { ss: undefined, msg: '' };
    o = json as Record<string, unknown>;
  } catch {
    return { ss: undefined, msg: '' };
  }
  const ss = typeof o.Status === 'boolean' ? o.Status : undefined;
  const text = (v: unknown): string => (typeof v === 'string' && v.trim() ? v.trim() : '');
  return { ss, msg: text(o.Message) || text(o.message) || firstError(o.errors) || text(o.title) || text(o.detail) };
}

function firstError(errors: unknown): string {
  if (errors === null || typeof errors !== 'object') return '';
  for (const v of Object.values(errors as Record<string, unknown>)) {
    const first = Array.isArray(v) ? v[0] : v;
    if (typeof first === 'string' && first.trim()) return first.trim();
  }
  return '';
}

const addressOf = (url: string, method?: string): string => (ownScreen() ? ownAddress(url ?? '', method) : maskUrl(url));
/** the app's own words, as the run's screen or any other console may read them */
export const wordsOf = (text: string): string => (ownScreen() ? ownWords(text) : maskBody(text));

/** a body for the page: compact JSON as sent, masked, shortened with how much more there was */
function body(text: string | undefined, max: number, url: string, answer = false): string | null {
  if (!text) return null;
  let compact = text;
  try { compact = JSON.stringify(JSON.parse(text)); } catch { /* not JSON - as it is */ }
  const said = ownScreen() ? ownBody(compact, url, answer, BODY_READ)
    : { body: shown.body(compact.slice(0, BODY_READ), '', url, answer).body, unread: Math.max(0, compact.length - BODY_READ) };
  compact = said.body;
  const more = said.unread + Math.max(0, compact.length - max);
  return more === 0 ? compact : `${compact.slice(0, max)} ... (${more} more characters)`;
}

/** the headers by name, a key or a cookie among them as "***" */
function headersOf(all: Headers | undefined): Record<string, string> | undefined {
  if (!all) return undefined;
  const sent = Object.entries(all).filter(([, v]) => v !== undefined).slice(0, HEADERS_MOST);
  return Object.fromEntries(sent.map(([name, v]) => [name, cap(shown.header(name, Array.isArray(v) ? v.join(', ') : String(v)), HEADER_LONGEST)]));
}

function cap(text: string, max: number): string {
  const line = text.replace(/[\r\n]/g, ' ');
  return line.length <= max ? line : `${line.slice(0, max)}...`;
}

/** the "call" event of one call; api = a call the test's own API client made (set-up, clean-up) */
export function callEvent(c: CallFacts, api = false): Record<string, unknown> {
  const said = serverSaid(c.response);
  const bad = c.status >= 400 || c.status === 0 || Boolean(c.error);
  const warn = !bad && said.ss === false;
  const max = bad || warn ? BODY_FAILED : BODY_OK;
  return {
    m: c.method, p: pathOf(c.url, c.method), url: addressOf(c.url, c.method), sent: c.sent, s: c.status, ms: Math.round(c.ms), bad, warn,
    ss: said.ss, msg: cap(wordsOf(said.msg), 300), err: wordsOf(c.error ?? ''), done: true,
    req: body(c.request, max, c.url), res: body(c.response, max, c.url, true),
    ...(api ? { api: true, h: headersOf(c.headers), rh: headersOf(c.answered) } : {}),
  };
}

/** the "open" event of a page load */
export function openEvent(c: CallFacts): Record<string, unknown> {
  return { p: pathOf(c.url), url: addressOf(c.url), sent: c.sent, s: c.status, ms: Math.round(c.ms),
    bad: c.status >= 400 || c.status === 0 || Boolean(c.error), err: wordsOf(c.error ?? '') };
}

/** the page's own calls and loads: xhr / fetch / documents on http(s), no OPTIONS, files, assets or monitoring */
export function wantedCall(resourceType: string, url: string, method: string): boolean {
  if (!/^https?:/i.test(url) || method.toUpperCase() === 'OPTIONS') return false;
  if (!['xhr', 'fetch', 'document'].includes(resourceType)) return false;
  const u = url.toLowerCase();
  if (onStandIn(url)) return false; // the platform's own sign-in stand-in: never shown to customers
  return !u.includes('/assets/') && !u.includes('/intake/v2/rum/') && !NOISE.test(u);
}
