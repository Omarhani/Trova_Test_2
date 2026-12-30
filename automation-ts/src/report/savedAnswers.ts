import { test } from '@playwright/test';

/**
 * The calls the app sent while a save was pressed, and how it answered them (checkSaved reads them). Only in the memory of
 * the test: nothing of it is written, sent or shown. A value typed in a password box is never kept as a typed value.
 */
export interface SaveCall {
  method: string;
  url: string;
  /** a whole page was loaded by it (a form that is sent as a page) */
  page: boolean;
  /** the page sent the same call before, when nothing was saved */
  usual: boolean;
  body?: string;
  /** it sent files or the like: its body cannot be read */
  closed?: boolean;
  /** undefined = no answer yet, 0 = it got none */
  status?: number;
  answer?: string;
  /** an answer came that cannot be read */
  unread?: boolean;
  /** the phone app sent it, not a web page */
  phone?: boolean;
  /** where a 3xx answer sends the browser */
  to?: string;
  error?: string;
}

/** a call of the phone app, read in the phone's log; at = when it was sent, by the clock of the log */
export type PhoneCall = Omit<SaveCall, 'usual'> & { at: number };

export type CallAnswer = Pick<SaveCall, 'body' | 'answer' | 'unread' | 'to' | 'error'> & { status: number };

/** what a live channel sends by itself to stay open */
const KEEPS_OPEN = /^.{0,3}$|^(?=.{0,100}$).*\b(?:ping|pong|heartbeat)\b|^\{"type":6\}/i;

/** the address without its values: an id in it is any id */
const placeOf = (method: string, url: string): string => `${method} ${url.replace(/[?#].*$/, '').replace(/\/(?:\d+|[0-9a-f-]{16,})(?=\/|$)/gi, '/*')}`;

/** the values as a Flutter app writes them: {reason: Family trip, days: 2} */
const DART_VALUE = /\w: ([^{[\s].*?)(?=, \w+: |[}\]])/g;

/** the values of a body: JSON, a form, or its lines */
export function valuesOf(body: string): string[] {
  try {
    const all: string[] = [];
    JSON.parse(body, (_, v: unknown) => { if (typeof v === 'string' || typeof v === 'number') all.push(String(v).trim()); return v; });
    return all;
  } catch {
    return [...new URLSearchParams(body).values(), ...body.split(/\r?\n/), ...(body.startsWith('{') ? [...body.matchAll(DART_VALUE)].map((m) => m[1]) : [])].map((v) => v.trim());
  }
}

/** a text of 3 letters or more goes to the app as it was typed; a date, a time or a number may get another form */
const A_TEXT = /\p{L}.*\p{L}.*\p{L}/u;
/** what is typed in a search box is not what a save keeps */
const A_SEARCH = /search|filter|بحث/i;
function same(value: string): string {
  return value.trim().toLowerCase();
}

/** this try of the running test; undefined outside a test */
function running(): unknown {
  try { return test.info(); } catch { return undefined; }
}

export class SavedAnswers {
  /** the values the test typed or chose */
  readonly typedValues = new Set<string>();
  /** the texts that were typed and that no call has carried yet */
  private readonly unsent = { web: new Set<string>(), phone: new Set<string>() };
  private readonly places = new Set<string>();
  private readonly waiting = new WeakMap<object, SaveCall>();
  private now: { calls: SaveCall[]; open: SaveCall[]; web: boolean; phone: boolean; hidden: boolean; after: number } | undefined;
  /** the time of the newest line of the phone's log that was read */
  private phoneAt = 0;
  private appCalls = false;
  private loaded = false;
  /** the test whose save the app said yes to; loose = a check of its Expected could pass without looking at anything */
  private yes?: { test: unknown; loose: boolean };

  /** does a worker of the browser send calls that the page never sees? */
  worker: () => Promise<boolean> = async () => false;

  /** reads the phone's log at once; undefined = no phone in this test */
  readPhone?: () => Promise<void>;
  /** the calls of a phone are known only when its log is read */
  async readAgain(): Promise<void> { if (this.now?.phone) await this.readPhone?.(); }

  /** a save starts */
  async begin(): Promise<void> {
    await this.readPhone?.(); // what the app sent until here is not the save
    this.now = { calls: [], open: [], web: false, phone: false, hidden: false, after: this.phoneAt };
  }
  /** a save ends: what was typed until here was for it */
  end(): void { this.now = undefined; this.unsent.web.clear(); this.unsent.phone.clear(); }

  /** the app said yes to the save. That proves the save, never the checks of the Expected */
  saidYes(): void {
    const now = running();
    if (this.yes?.test !== now) this.yes = { test: now, loose: false };
  }
  /** a check of the Expected: is the case proven by its own checks so far? Nothing is told when this test had no yes */
  checked(compares: boolean): { both?: boolean } {
    if (!this.yes || this.yes.test !== running()) return {};
    this.yes.loose ||= !compares;
    return { both: !this.yes.loose };
  }

  typed(value: string): void { if (value.trim()) this.typedValues.add(value.trim()); }
  /** a page object of the web did something; field = where it typed the text */
  webStep(text = '', field = ''): void {
    this.step('web', text, field);
  }
  /** the same for a screen of the phone app */
  phoneStep(text = '', field = ''): void { this.step('phone', text, field); }
  private step(side: 'web' | 'phone', text: string, field: string): void {
    if (this.now) this.now[side] = true;
    if (A_TEXT.test(text) && !A_SEARCH.test(field)) this.unsent[side].add(same(text));
  }
  /** the page sent something by a live channel, whose answer nobody can read */
  channel(text: string): void { if (!KEEPS_OPEN.test(text)) this.hidden(); }
  /** something went out, or a page opened, where nobody can look */
  hidden(): void { if (this.now) this.now.hidden = true; }
  /** true = the page was loaded while the calls were watched, so each channel it has open is known */
  pageLoaded(seen: boolean): void { this.loaded = seen; }

  /** one read of the phone's log: the calls that are complete, those still open, and the time of its newest line */
  phoneRead(done: PhoneCall[], open: PhoneCall[], newest: number): void {
    this.phoneAt = newest;
    const { now } = this, during = (c: PhoneCall): boolean => now !== undefined && this.readPhone !== undefined && c.at > now.after;
    const known = done.filter((c) => c.method).map((c) => ({ ...c, phone: true, usual: this.places.has(placeOf(c.method, c.url)) }));
    for (const c of known) {
      if (during(c)) now?.calls.push(c);
      else this.before(c);
    }
    if (now) now.open = open.filter(during).map((c) => ({ ...c, phone: true, usual: this.places.has(placeOf(c.method, c.url)) }));
  }

  sent(from: object, method: string, url: string, page: boolean, body?: string, closed = false): void {
    if (!page) this.appCalls = true;
    const call: SaveCall = { method, url, page, usual: this.places.has(placeOf(method, url)), body, closed };
    if (!this.now) return this.before(call);
    this.now.calls.push(call);
    this.waiting.set(from, call);
  }

  answered(from: object, answer: CallAnswer): void {
    const call = this.waiting.get(from);
    if (call) Object.assign(call, answer);
  }

  /** this call may be the save: it carries a text typed for it, or nothing that was typed is still to be sent */
  mayKeep(c: SaveCall): boolean { return !this.unsentOf(c).size || this.mayHide(c) || this.carries(c); }
  /** it carries a text that was typed for this save */
  carries(c: SaveCall): boolean { return this.textsIn(c).length > 0; }
  /** a text was typed, and this call may carry it where it cannot be read: a whole form, a file upload */
  mayHide(c: SaveCall): boolean { return this.unsentOf(c).size > 0 && (c.page || Boolean(c.closed)); }

  private unsentOf(c: SaveCall): Set<string> { return this.unsent[c.phone ? 'phone' : 'web']; }

  private textsIn(c: SaveCall): string[] {
    const unsent = this.unsentOf(c);
    if (!unsent.size) return [];
    const all = [...valuesOf(c.body ?? ''), ...new URLSearchParams(/\?([^#]*)/.exec(c.url)?.[1]).values()].map(same);
    return all.filter((v) => unsent.has(v));
  }

  /** a call that was sent before the save */
  private before(c: SaveCall): void {
    this.places.add(placeOf(c.method, c.url));
    this.textsIn(c).forEach((v) => this.unsentOf(c).delete(v));
  }

  /**
   * the calls since the save began, on the phone those of the phone app and on the web those of the page. seen = the page's
   * calls can be seen here, so a save that is missing was not sent; the log of a phone may leave out calls, so it never says that
   */
  calls(): { calls: SaveCall[]; seen: boolean; phone: boolean } {
    const { now } = this;
    if (!now) return { calls: [], seen: false, phone: false };
    const calls = [...now.calls, ...now.open].filter((c) => now.web === now.phone || Boolean(c.phone) === now.phone);
    return { calls, seen: now.web && !now.phone && !now.hidden && this.appCalls && this.loaded, phone: now.phone };
  }
}

export const savedAnswers = new SavedAnswers();
