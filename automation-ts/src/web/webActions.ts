import { errors, Locator, Page } from '@playwright/test';
import { foundHarder } from './webLookHarder';
import { emit } from '../report/liveEvents';
import { savedAnswers } from '../report/savedAnswers';
import { typedValue, ValueFields } from '../report/typedValue';
import { currentStep, nextStep } from '../report/stepNumbers';
import { markStep } from './stepMark';
import { stepPictures } from './stepPictures';
import { settle } from './covers';
import { countWhenLoaded } from './loadedCount';
import { readFrom, sayMatches, shownCount, shownOnly } from './shownCount';
import { followRequests } from './netBusy';
import { readSwitchFacts, switchIsOn } from './switchState';
import { withoutClose } from './uiText';
import { locate } from './anyOf';
import { doneOrMessage } from './browserMessages';
import { dotsForHidden } from './hiddenBox';
import { ownBoxReady, passwordBox } from './ownBox';
import { stepGuard } from './signin/signedOutStep';
import { actionStarts, messageAfterAction } from './shownMessages';
import { pagePattern, sameWords } from '../core/sameWords';
import { answerWithin, mustSee, waitFor } from '../core/dynamicWait';
import { fieldMessageShows } from './fieldMessages';
import { itsWord } from './asWritten';

/** the least time the action itself gets once its element showed (it was found: only its own readiness is left) */
export const ACTION_FLOOR_MS = 5_000;

/**
 * The page actions every web page object stands on - wait for the element, act, say the step in the platform's live feed.
 * A wait fails in plain words (what did not happen within N s).
 */
export class WebActions {

  constructor(protected readonly page: Page) {
    followRequests(page); // a list is counted only once its answer came
  }

  protected async click(selector: string, seconds: number, element = selector): Promise<void> {
    this.say('click', element, selector);
    const found = this.at(selector);
    await this.lookedFor(selector, async () => {
      const left = await this.marked(found, 'click', seconds);
      actionStarts(this.page); // the message this click brings is one shown from now on
      await doneOrMessage(this.page, found.click({ timeout: left }));
    });
    this.picture();
  }

  /** empties the field (both ends) and types the value */
  protected async type(selector: string, seconds: number, value: string, element = selector): Promise<void> {
    const found = this.at(selector);
    const secret = await passwordBox(found, seconds * 1000);
    this.say('type', element, selector, typedValue(element, selector, value, secret));
    await this.lookedFor(selector, async () => {
      const left = await this.marked(found, 'type', seconds);
      const force = await ownBoxReady(found, left);
      await dotsForHidden(found, value, left);
      await found.fill('', { timeout: left, force });
      await found.fill(value, { timeout: seconds * 1000, force });
    });
    this.picture();
  }

  /** a read-only box a picker fills (date / time): its value set by script with input + change, as the picker does */
  protected async putValue(selector: string, seconds: number, value: string, element = selector): Promise<void> {
    this.say('type', element, selector, typedValue(element, selector, value));
    const found = this.at(selector);
    await this.lookedFor(selector, async () => {
      await found.waitFor({ state: 'attached', timeout: seconds * 1000 });
      await this.markFound(found, 'type');
      await dotsForHidden(found, value, ACTION_FLOOR_MS);
      await found.evaluate((e, v) => {
        const box = e as HTMLInputElement;
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(box, v);
        box.dispatchEvent(new Event('input', { bubbles: true }));
        box.dispatchEvent(new Event('change', { bubbles: true }));
      }, value);
    });
    this.picture();
  }

  /** a click the page's script makes on the element's button (one a layer still fading out would catch) */
  protected async clickByScript(selector: string, seconds: number, element = selector): Promise<void> {
    this.say('click', element, selector);
    const found = this.at(selector);
    await this.lookedFor(selector, async () => {
      await found.waitFor({ state: 'attached', timeout: seconds * 1000 });
      await this.markFound(found, 'click');
      actionStarts(this.page);
      await found.evaluate((e) => ((e.closest('button') ?? e) as HTMLElement).click());
    });
    this.picture();
  }

  protected async textOf(selector: string, seconds: number): Promise<string> {
    await this.visible(selector, seconds);
    return (await this.at(selector).innerText()).trim();
  }

  /** a text shows on the page (any shown element holding it) within seconds - every page's check of what it shows */
  async shows(text: string, seconds = 10): Promise<boolean> {
    return this.page.getByText(/[\u0600-\u06FF]/.test(text) ? pagePattern(text) : text).filter({ visible: true }).first()
      .waitFor({ state: 'visible', timeout: seconds * 1000 }).then(() => true, () => false);
  }

  protected async isShownWithin(selector: string, seconds: number): Promise<boolean> {
    return this.at(selector).waitFor({ state: 'visible', timeout: seconds * 1000 }).then(() => true, () => readFrom(this.all(selector), false));
  }

  protected async isGoneWithin(selector: string, seconds: number): Promise<boolean> {
    const gone = await shownOnly(this.all(selector)).first().waitFor({ state: 'hidden', timeout: seconds * 1000 }).then(() => true, () => false);
    return gone || readFrom(this.all(selector), false);
  }

  /**
   * the number of matches a person can see (shownCount) once it is expected (waits up to seconds); the last count read otherwise. Read only
   * once the list finished loading, the expected count seen twice (countWhenLoaded); -1 = it never finished loading
   */
  protected async countBecomes(selector: string, expected: number, seconds: number): Promise<number> {
    const seen = await countWhenLoaded(this.page, () => shownCount(this.all(selector)), expected, seconds);
    return seen === expected ? seen : readFrom(this.all(selector), seen);
  }

  /** the field's value once it shows expected (waits up to seconds); what it holds otherwise */
  protected async valueBecomes(selector: string, expected: string, seconds: number): Promise<string> {
    await this.visible(selector, seconds);
    let value = '';
    const its = itsWord(this.page, expected);
    await waitFor(async () => sameWords(value = await this.at(selector).inputValue(), expected) || its(value),
      { maxMs: seconds * 1000, everyMs: 250, lastingErrorFails: true });
    return value;
  }

  /** a message box's own words once it shows (a close mark "×" left out, spaces made single); "" when none shows */
  protected async messageOf(selector: string, seconds: number): Promise<string> {
    if (!(await this.isShownWithin(selector, seconds))) return '';
    return withoutClose(await this.at(selector).innerText().catch(() => ''));
  }

  /**
   * an expected error / validation message of a field (its locator or label), with messageOf's wording: the field left
   * first, then waited for until it holds expected; the message seen, "" when none (fieldMessages)
   */
  protected async fieldMessageShows(field: string | undefined, expected: string, seconds = 10): Promise<string> {
    return this.guarded(() => fieldMessageShows(this.page, field, expected, seconds, itsWord(this.page, expected)));
  }

  /**
   * the toast check: the message expected among those the page showed since the last click - kept as they
   * show, so one that came and went counts - or in the box now; waited up to seconds. Else the last one seen, "" when none
   */
  protected async toastAfterAction(selector: string, expected: string, seconds: number): Promise<string> {
    const want = withoutClose(expected), its = itsWord(this.page, want);
    return messageAfterAction(this.page, (t) => sameWords(t, want) || its(t), seconds, () => this.firstText(selector));
  }

  /** the first message the page showed since the last click that isIt (any, by default) - as toastAfterAction */
  protected async firstToastAfterAction(selector: string, seconds: number, isIt: (t: string) => boolean = (t) => t !== ''): Promise<string> {
    return messageAfterAction(this.page, isIt, seconds, () => this.firstText(selector));
  }

  /** the first match's text now ("" when none is there) - never waits */
  private async firstText(selector: string): Promise<string> {
    const found = this.all(selector).first();
    return (await found.count()) > 0 ? withoutClose(await found.innerText({ timeout: 1000 }).catch(() => '')) : '';
  }

  /** the element's message once it reads expected (waits up to seconds); the last message seen, "" when none showed */
  protected async textBecomes(selector: string, expected: string, seconds: number): Promise<string> {
    const want = withoutClose(expected), its = itsWord(this.page, want);
    let last = '';
    await waitFor(async () => {
      const found = this.all(selector).first();
      if ((await found.count()) > 0) last = withoutClose(await found.innerText().catch(() => last));
      return sameWords(last, want) || its(last);
    }, { maxMs: seconds * 1000, everyMs: 250, lastingErrorFails: true });
    return sameWords(last, want) || its(last) ? last : readFrom(this.all(selector), last);
  }

  /** true once every shown match is disabled (disabled or aria-disabled="true") within seconds; false when it stays enabled */
  protected async isDisabledWithin(selector: string, seconds: number): Promise<boolean> {
    return (await waitFor(async () => {
      const states = await this.all(selector).evaluateAll((all) => all
        .filter((e) => e.getClientRects().length > 0)
        .map((e) => (e as HTMLButtonElement).disabled === true || e.getAttribute('aria-disabled') === 'true'));
      return states.length > 0 && states.every(Boolean);
    }, { maxMs: seconds * 1000, everyMs: 250, lastingErrorFails: true })) === true || readFrom(this.all(selector), false);
  }

  /** true as soon as a shown match is enabled; false when none is within seconds */
  protected async isEnabledWithin(selector: string, seconds: number): Promise<boolean> {
    return (await waitFor(async () => {
      const states = await this.all(selector).evaluateAll((all) => all
        .filter((e) => e.getClientRects().length > 0)
        .map((e) => (e as HTMLButtonElement).disabled !== true && e.getAttribute('aria-disabled') !== 'true'));
      return states.some(Boolean);
    }, { maxMs: seconds * 1000, everyMs: 250, lastingErrorFails: true })) === true || readFrom(this.all(selector), false);
  }

  /** the number of matches a person can see once there is at least one (waits up to seconds); 0 when none came */
  protected async rowsShownWithin(selector: string, seconds: number): Promise<number> {
    await shownOnly(this.all(selector)).first().waitFor({ state: 'visible', timeout: seconds * 1000 }).catch(() => undefined);
    return readFrom(this.all(selector), await shownCount(this.all(selector)));
  }

  /** the count once the list has settled: the same count on 3 looks in a row (0.5 s apart), at most seconds */
  protected async settledCount(selector: string, seconds: number): Promise<number> {
    let last = -1;
    let same = 0;
    await waitFor(async () => {
      const now = await shownCount(this.all(selector));
      same = now === last ? same + 1 : 0;
      last = now;
      return same >= 3;
    }, { maxMs: seconds * 1000, everyMs: 500, lastingErrorFails: true });
    return readFrom(this.all(selector), Math.max(last, 0));
  }

  /** the field's value once it shows (up to 10 s); "" when it has none */
  protected async valueOf(selector: string): Promise<string> {
    await this.isShownWithin(selector, 10);
    return this.at(selector).inputValue().catch(() => '');
  }

  /** sets a switch on or off: reads it first, clicks only when it differs, then waits for the new state */
  protected async setSwitch(selector: string, on: boolean, seconds: number, name: string): Promise<void> {
    if (!(await this.isShownWithin(selector, Math.max(seconds, 20)))) {
      throw new Error(`The ${name} switch was not on the screen within ${Math.max(seconds, 20)} s - the page did not finish loading`);
    }
    await this.settled(5);
    if (switchIsOn(await this.at(selector).evaluate(readSwitchFacts)) === on) return;
    const action = on ? 'switch-on' : 'switch-off';
    this.say(action, name, selector);
    await this.markFound(this.at(selector), action);
    await this.guarded(() => this.at(selector).click({ timeout: seconds * 1000 })).catch(() => this.at(selector).evaluate((e) => (e as HTMLElement).click()));
    await mustSee(async () => switchIsOn(await this.at(selector).evaluate(readSwitchFacts)) === on,
      { maxMs: seconds * 1000, everyMs: 250 }, `the ${name} switch turns ${on ? 'on' : 'off'}`, () => `it stayed ${on ? 'off' : 'on'} for ${seconds} s`);
    this.picture();
  }

  /** presses a key in the field (e.g. Tab, so the form checks it) */
  protected async pressKey(selector: string, seconds: number, key: string, element = selector): Promise<void> {
    this.say('press ' + key, element, selector);
    const found = this.at(selector);
    await this.lookedFor(selector, async () => {
      const left = await this.marked(found, 'press ' + key, seconds);
      await found.press(key, { timeout: left });
    });
    this.picture();
  }

  /** the page has settled: loaded, no loading layer (max seconds) - never a fixed sleep */
  protected async settled(seconds: number): Promise<void> {
    await settle(this.page, seconds * 1000);
  }

  /** waits until the element shows; fails in plain words naming it */
  protected async shown(selector: string, seconds: number, element: string): Promise<Locator> {
    const found = this.at(selector);
    await this.lookedFor(selector, () => found.waitFor({ state: 'visible', timeout: seconds * 1000 })).catch((e: unknown) => {
      throw new Error(`${element} did not show within ${seconds} s`, { cause: e });
    });
    return found;
  }

  private async visible(selector: string, seconds: number): Promise<void> {
    await this.lookedFor(selector, () => this.at(selector).waitFor({ state: 'visible', timeout: seconds * 1000 })).catch((e: unknown) => {
      throw new Error(`"${selector}" did not show within ${seconds} s`, { cause: e });
    });
  }

  /** one wait or action through the run's step guard: a mid-test sign-out signs in again and runs it once more; stuck = step help */
  protected guarded<T>(step: () => Promise<T>): Promise<T> {
    return stepGuard.once(this.page, step);
  }

  /**
   * a step through the guard whose control did not show in time first looks harder
   * (settle, read again, scroll to the end: webLookHarder) and is tried once more; still not there = the step's own failure
   * (step help, then Failed). Only on the failing path: a control that is there costs nothing.
   */
  protected lookedFor<T>(selector: string, step: () => Promise<T>): Promise<T> {
    return this.guarded(() => step().catch(async (e: unknown) => {
      // a control seen but blocked (disabled, covered) will not come by scrolling: fail after one wait
      if (!(e instanceof errors.TimeoutError) || await this.at(selector).first().isVisible().catch(() => false)
        || !(await foundHarder(this.page, this.at(selector)))) throw e;
      return step();
    }).catch(async (e: unknown) => {
      await sayMatches(this.all(selector));
      throw e;
    }));
  }

  protected at(selector: string): Locator {
    return this.all(selector).first();
  }

  /** every match of the selector (an anyOf of mixed kinds too) */
  protected all(selector: string): Locator {
    return locate(this.page, selector);
  }

  /**
   * the step's element marked for its picture once it shows (a numbered box, a click mark for a mouse step), after
   * the picture before it is taken (1 s at most); gives back the time left of the step's own wait, never under
   * ACTION_FLOOR_MS - the action is not cut once its wait found the element
   */
  protected async marked(found: Locator, action: string, seconds: number): Promise<number> {
    if (!stepPictures.on()) return seconds * 1000;
    const until = Date.now() + seconds * 1000;
    await found.waitFor({ state: 'visible', timeout: seconds * 1000 });
    await this.markFound(found, action);
    return Math.max(ACTION_FLOOR_MS, until - Date.now());
  }

  /** the shown element marked for the step's picture (nothing in a run without pictures) */
  protected async markFound(found: Locator, action: string): Promise<void> {
    if (!stepPictures.on()) return;
    await answerWithin(stepPictures.done(this.page), 1000, undefined);
    await markStep(found, currentStep(), action);
  }

  /** the live Browser's picture of the step just done (every step its own; the test never waits for it) */
  protected picture(): void {
    stepPictures.shoot(this.page, currentStep());
  }

  /** one step line; value = what it typed or chose (a secret as *** with its reference) */
  protected say(action: string, element: string, selector: string, value: ValueFields | Record<string, never> = {}): void {
    savedAnswers.webStep(action === 'type' ? value.v : '', `${element} ${selector}`);
    emit('step', { n: nextStep(), a: action, e: element, l: selector.slice(0, 160), ...value });
  }
}
