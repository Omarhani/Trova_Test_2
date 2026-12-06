import { afterSearch, CALM_MS, firstResult, listFailed, ListClock, oneLine, realOption, seenWords } from '../core/listSearch';
import { typedValue } from '../report/typedValue';
import { AppRequests } from './appRequests';
import { mustSee, waitFor } from '../core/dynamicWait';
import { WebForms } from './webForms';

/** a list that is not a real select: the field that opens it, every option of the open list, its search box (none = the field itself) */
export interface ListParts {
  field: string;
  options: string;
  search?: string;
}

/** the wait for the options of a list that opens with them */
const OPEN_SECONDS = 5;
/** the longest wait for a list the app still loads */
const LOADING_SECONDS = 10;
/** the same for a field that is its own search: it may fill only while typing */
const TYPED_SECONDS = 2;

/**
 * The two ways a step selects from a list: "Select" = the option with that very text, the whole list looked through;
 * "Search and select first" = the first result of searching the value, whatever its text. Both prove that the field shows
 * the chosen option.
 */
export class WebLists extends WebForms {
  /** Select: the option whose text is exactly value; the options seen when it is not in the list */
  protected async selectInList(list: ListParts, value: string, seconds: number, element = list.field): Promise<void> {
    const want = oneLine(value);
    const seen = new Set(await this.opened(list, seconds, element));
    const shows = async (): Promise<boolean> => (await this.optionTexts(list)).includes(want);
    if (!(await shows()) && list.search) {
      await this.type(list.search, seconds, value, element);
      const result = await afterSearch([...seen], () => this.optionTexts(list), seconds, this.clock());
      if ('found' in result) result.found.forEach((t) => seen.add(t));
      if (!(await shows())) await this.type(list.search, seconds, '', element);
    }
    if (!(await shows())) await this.lookThrough(list, want, seen, seconds);
    if (!(await shows())) throw listFailed(`${value} is in the ${element} list`, seenWords([...seen]));
    await this.chooseOption(list, want, seconds, element);
  }

  /** Search and select first: types value in the list's search, takes the first result and gives its text back; element = the list's name on the screen */
  protected async searchAndSelectFirst(list: ListParts, value: string, seconds: number, element: string): Promise<string> {
    const requests = new AppRequests(this.page);
    try {
      const before = await this.opened(list, seconds, element, requests);
      const box = list.search ?? list.field;
      if (!(await this.typable(box))) throw listFailed(`the ${element} list has a search`, 'this list has no search');
      await this.type(box, seconds, value, element);
      const result = await afterSearch(before, () => this.optionTexts(list), seconds, this.clock(requests));
      const first = 'found' in result ? firstResult(result.found, before, value, element) : undefined;
      if (first === undefined) throw listFailed(`the search for ${value} in ${element} gives a result`, 'why' in result ? result.why : 'no result');
      await this.chooseOption(list, first, seconds, element);
      return first;
    } finally {
      requests.stop();
    }
  }

  /** the field clicked when its list is not open; the options it opens with (none = a list that fills while typing) */
  private async opened(list: ListParts, seconds: number, element: string, requests?: AppRequests): Promise<string[]> {
    if ((await this.optionTexts(list)).length === 0) await this.click(list.field, seconds, element);
    const from = Date.now();
    const until = from + Math.min(seconds, list.search ? OPEN_SECONDS : TYPED_SECONDS) * 1000;
    const calm = requests ? CALM_MS : 0; // a search needs the whole list as it was before it
    let last: string[] = [];
    let now: string[] = [];
    let calmFrom = from;
    // done once calm, or at the open limit (the loading limit while the app still answers)
    await waitFor(async () => {
      now = await this.optionTexts(list);
      const busy = requests?.busy() ?? false;
      if (busy || now.join('\n') !== last.join('\n')) calmFrom = Date.now();
      else if (now.length > 0 && Date.now() - calmFrom >= calm) return true;
      last = now;
      return Date.now() >= (requests && (busy || now.length > 0) ? from + LOADING_SECONDS * 1000 : until);
    }, { maxMs: Math.max(until, from + LOADING_SECONDS * 1000) - from, everyMs: 200 });
    return now;
  }

  /**
   * scrolls the list to its end (a list that loads or draws while scrolled) until want shows, nothing new came on 4 looks
   * or the step's time is over; every option seen is added
   */
  private async lookThrough(list: ListParts, want: string, seen: Set<string>, seconds: number): Promise<void> {
    let quiet = 0;
    await waitFor(async () => {
      const texts = await this.optionTexts(list);
      const size = seen.size;
      texts.forEach((t) => seen.add(t));
      if (texts.includes(want)) return true;
      quiet = seen.size > size ? 0 : quiet + 1;
      if (quiet >= 4) return true;
      await this.all(list.options).last().scrollIntoViewIfNeeded({ timeout: 1000 }).catch(() => undefined);
      return false;
    }, { maxMs: seconds * 1000, everyMs: 250 });
  }

  /** clicks the first option with this text and proves that the field shows it */
  private async chooseOption(list: ListParts, text: string, seconds: number, element: string): Promise<void> {
    const at = (await this.options(list)).indexOf(text);
    if (at < 0) throw listFailed(`${text} is in the ${element} list`, 'it went away before it was selected');
    const option = this.all(list.options).nth(at);
    this.say('select', element, list.field, typedValue(element, list.field, text));
    await this.markFound(option, 'select');
    await this.guarded(() => option.click({ timeout: seconds * 1000 }));
    let shown = '';
    await mustSee(async () => (shown = await this.fieldShows(list.field)).includes(text), { maxMs: seconds * 1000, everyMs: 200 },
      `${element} shows ${text}`, () => (shown ? `it shows ${shown}` : 'it shows nothing'));
    this.picture();
  }

  /** what the field shows: its text, its own value and the boxes inside it */
  private async fieldShows(field: string): Promise<string> {
    return oneLine(await this.at(field).evaluate((e) => [(e as HTMLInputElement).value ?? '', (e as HTMLElement).innerText ?? '',
      ...[...e.querySelectorAll('input')].map((i) => i.value)].join(' '), undefined, { timeout: 2000 }).catch(() => ''));
  }

  private async typable(selector: string): Promise<boolean> {
    if (!(await this.isShownWithin(selector, OPEN_SECONDS))) return false;
    return this.at(selector).evaluate((e) => (e instanceof HTMLInputElement || e instanceof HTMLTextAreaElement)
      ? !e.readOnly && !e.disabled : (e as HTMLElement).isContentEditable).catch(() => false);
  }

  /** the shown, enabled options that are real ones */
  private async optionTexts(list: ListParts): Promise<string[]> {
    return (await this.options(list)).filter((t) => t !== '');
  }

  /** one text per match of the options' locator, "" for one that cannot be picked */
  private async options(list: ListParts): Promise<string[]> {
    const texts = await this.all(list.options).evaluateAll((all) => all.map((e) => {
      const off = e.getAttribute('aria-disabled') === 'true' || e.hasAttribute('disabled') || /\bdisabled\b/.test(e.getAttribute('class') ?? '');
      return off || e.getClientRects().length === 0 ? '' : (e as HTMLElement).innerText ?? '';
    }));
    return texts.map(oneLine).map((t) => (realOption(t) ? t : ''));
  }

  private clock(requests?: AppRequests): ListClock {
    return { now: () => Date.now(), pause: (ms) => this.page.waitForTimeout(ms), busy: () => requests?.busy() ?? false };
  }
}
