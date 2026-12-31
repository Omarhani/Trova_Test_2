import { typeText } from '../core/phoneTyping';
import { clearCommands, clearCount, FULL, typedRight, wrongField } from '../core/fieldKeys';
import { hiddenValues } from '../run/hiddenValues';
import { emit } from '../report/liveEvents';
import { savedAnswers } from '../report/savedAnswers';
import { lookedForNothing } from '../report/looks';
import { typedValue, ValueFields } from '../report/typedValue';
import { secretTyping } from '../report/savedSecrets';
import { currentStep, nextStep } from '../report/stepNumbers';
import { liveFrames } from '../report/liveFrames';
import { ScreenSnapshot } from './screenSnapshot';
import { SWIPE_MS, swipeLine, SwipeWay } from './phoneSwipe';
import { onPhone, phoneGoneError } from './phoneGone';
import { waitFor } from '../core/dynamicWait';
import { wordsIn } from '../core/sameWords';
import { PhoneFilm } from './phoneFilm';
import { Phone } from './phoneSession';
import { phoneAid, PhoneAid } from './phoneHelpAsk';
import { lookWithHelp, notShownWords } from './phoneStepHelp';
import { KnownPopup } from './knownPopups';
import { lookPastQuestions, noteMissed } from './permissionQuestion';
import { lookHarder } from './phoneLookHarder';
import { dayCell, dayOf, monthArrow, showsDay } from './phoneDate';
import { answerOf, optionalPopupSeconds, popupKind, popupNote, questionWords, systemPopup } from './optionalPopup';
import { serverFirst } from './appServer';
import { labelHeal } from './phoneLabelHeal';
import { testTitle } from '../run/aiHelp/stuckAt';
import { testData } from '../run/testData';
import { reopenApp } from './phoneReset';
import { keyboardDownOn } from './phoneKeyboardSession';
import { MoreDeps, openNotification, uploadFile } from './phoneMoreActions';
import { attachmentBytes } from '../web/attachments';

/** the time between two looks at the screen - never a fixed sleep (one read of the screen takes about 0.2 s) */
const LOOK_EVERY_MS = 200;
/** a screen that keeps moving longer than this is read as it is (a clock, a live list) */
const SETTLE_SECONDS = 3;
/** a calendar moved at most this many months to the day */
const MAX_MONTHS = 36;
/** a date picker's confirm button, English and Arabic */
const CONFIRM = /^(ok|done|set|confirm|apply|select|موافق|تم|حسنا|حسناً|تأكيد|اختيار)$/i;
/** a press and hold lasts 1 s */
const HOLD_MS = '1000';
/** drags at most to reach a scrolled-down list's top, the last one the pull */
const PULLS = 3;
/** what the screen shows, one key per element with words or an id - a new key after a hold = its menu */
function shownKeys(s: ScreenSnapshot): string[] {
  return s.nodes.map((n) => [n.text, n.desc, n.id].join('|')).filter((k) => k !== '||');
}

/**
 * The screen actions every phone screen object stands on: every check is a look at ONE page tree (ScreenSnapshot), taps go
 * where a finger would (the element's middle). A wait fails in plain words (what did not show within N s).
 */
export class PhoneActions {
  /** aid: a step whose element does not show asks the platform's step help */
  constructor(protected readonly phone: Phone, private readonly aid: PhoneAid = phoneAid) {}

  protected async tap(selector: string, seconds: number, element = selector): Promise<void> {
    if (systemPopup(selector)) return this.tapPopup(selector, seconds, element); // may or may not appear
    const [x, y] = await this.sayAt('click', element, selector, seconds); // the run screen's word ("tap" read as "tab")
    await this.shell('input', 'tap', String(x), String(y));
    this.picture();
  }

  /**
   * a step on Android's own permission question - it may or may not
   * appear, and that never decides the case. There: answered as the step says, with a warning. Not there within its
   * wait (3 s at most): the step is skipped with a warning - no step help, no failure. The case's own checks decide.
   */
  private async tapPopup(selector: string, seconds: number, element: string): Promise<void> {
    const s = await this.lookUntil((x) => x.has(selector), optionalPopupSeconds(seconds));
    const at = s?.middle(selector);
    if (!s || !at) {
      this.say('click', `${element} - not asked this time, skipped`, selector);
      popupNote(popupKind(element), false, element, answerOf(selector));
      noteMissed(testTitle(), selector, popupKind(element)); // its own answer when the question comes later
      return;
    }
    this.say('click', element, selector, s.mark(selector) ?? {});
    await this.shell('input', 'tap', String(at[0]), String(at[1]));
    this.picture();
    popupNote(popupKind(questionWords(s) || element), true, element, answerOf(selector));
  }

  /** a tap at a point, for an icon with no element of its own (placed from the element it sits on) */
  protected async tapAt(x: number, y: number, element: string): Promise<void> {
    this.say('click', element, `point ${x},${y}`);
    await this.shell('input', 'tap', String(x), String(y));
    this.picture();
  }

  /** the file of Test Data > Attachments chosen through the button's file picker; the form must show it */
  protected async upload(selector: string, seconds: number, file: string, element = selector): Promise<void> {
    const at = await this.sayAt('click', `${element} - upload "${file}"`, selector, seconds);
    await uploadFile(this.more, at, { name: file, bytes: attachmentBytes(file) }, seconds);
    this.picture();
  }

  /** the phone's notification with these words opened (the notification list read for about 10 s) */
  protected async openNotification(text: string, seconds = 10): Promise<void> {
    this.say('click', `Open the notification "${text}"`, 'notification list');
    await openNotification(this.more, text, seconds);
    this.picture();
  }

  private readonly more: MoreDeps = { shell: (...a) => this.shell(...a), look: () => this.look(), lookUntil: (m, k) => this.lookUntil(m, k),
    push: (to, bytes) => onPhone(() => this.phone.pushFile(to, bytes.toString('base64'))) };

  /** taps the match that shows this text on the screen just looked at; false = it is not there */
  protected async tapMatch(s: ScreenSnapshot, selector: string, text: string): Promise<boolean> {
    const at = s.middle(selector, text);
    if (!at) return false;
    this.say('click', text, selector, s.mark(selector, text) ?? {});
    await this.shell('input', 'tap', String(at[0]), String(at[1]));
    this.picture();
    return true;
  }

  /**
   * taps the field the way a finger does, empties it from both ends (core/fieldKeys), types the value
   * with real key presses (core/phoneTyping, Arabic through the Unicode keyboard) and reads the box back: it must hold exactly
   * select all + delete took one letter off the account code and the step went on
   * green. A box left wrong is emptied and typed once more (a lost key), then the step fails as Expected / Actual.
   */
  protected async type(selector: string, seconds: number, value: string, element = selector): Promise<void> {
    let shown: ValueFields = { v: value }; // a password box or a saved secret (also box by box) is a secret too
    let seen: ScreenSnapshot | undefined;
    let [x, y] = await this.sayAt('type', element, selector, seconds,
      (s) => (seen = s, shown = typedValue(element, selector, value, s?.field(selector)?.password === true || secretTyping.isSecret(value))));
    if (hiddenValues.has(value)) emit('secret', { hidden: true, seen: seen?.field(selector)?.password !== true }); // no picture of an open box
    if (await serverFirst(seen, value, { tapAt: (tx, ty, e) => this.tapAt(tx, ty, e), lookUntil: (m, k) => this.lookUntil(m, k), drag: (from, to, ms, e) => this.dragLine(from, to, ms, e) })) // the app's server before a saved login value
      [x, y] = (await this.look()).middle(selector) ?? [x, y];
    await this.shell('input', 'tap', String(x), String(y));
    if (await this.typedInto(selector, value, clearCount((await this.look()).field(selector)))) return this.keyboardAway();
    await this.shell('input', 'tap', String(x), String(y));
    const field = (await this.typedInto(selector, value, FULL)) ? undefined : (await this.look()).field(selector);
    await this.keyboardAway();
    if (field) throw new Error(wrongField(element, value, field.text, shown.secret === true));
  }

  /** the keyboard away after typing, then the step's picture; never fails the step */
  private async keyboardAway(): Promise<void> {
    await keyboardDownOn(this.phone, this.shell).catch(() => undefined);
    this.picture();
  }

  /** empties the focused box with this many delete keys and types the value; true when the box then holds exactly it */
  private async typedInto(selector: string, value: string, keys: number): Promise<boolean> {
    for (const command of clearCommands(keys)) await this.shell(...command);
    await typeText(this.shell, value);
    return typedRight((await this.look()).field(selector), value);
  }

  /** the screen now: one page tree */
  protected async look(): Promise<ScreenSnapshot> {
    return ScreenSnapshot.of(await onPhone(() => this.phone.getPageSource()));
  }

  /**
   * looks until the screen matches (every 0.2 s, at most seconds) through the shared dynamic wait: the last look when it
   * did, else undefined. A passing read error is "not yet", one that lasts fails with its words, a phone gone at once
   */
  protected async lookUntil(match: (s: ScreenSnapshot) => boolean, seconds: number): Promise<ScreenSnapshot | undefined> {
    return waitFor(async () => { const s = await this.look(); return match(s) && s; },
      { maxMs: seconds * 1000, everyMs: LOOK_EVERY_MS, stopOn: phoneGoneError, lastingErrorFails: true });
  }

  /** a text shows on the screen (an element's text or description holds it) within seconds - every screen's check */
  async shows(text: string, seconds = 10): Promise<boolean> {
    const holds = wordsIn(text);
    return (await this.lookUntil((s) => s.nodes.some((n) => holds(n.text) || holds(n.desc)), seconds)) !== undefined;
  }

  protected async isPresent(selector: string, seconds: number): Promise<boolean> {
    return (await this.lookUntil((s) => s.has(selector), seconds)) !== undefined || lookedForNothing(false);
  }

  /** the element left the screen within seconds (a loading layer, a message, a dialog) - never a fixed wait */
  protected async isGoneWithin(selector: string, seconds: number): Promise<boolean> {
    return (await this.lookUntil((s) => !s.has(selector), seconds)) !== undefined;
  }

  /** the field's text (or the element's text / description) once it shows; "" when it has none - a password is never read */
  protected async valueOf(selector: string, seconds = 10): Promise<string> {
    const s = await this.lookUntil((x) => x.has(selector), seconds);
    const field = s?.field(selector);
    return field ? (field.password ? '' : field.text) : s ? s.texts(selector)[0] ?? '' : lookedForNothing('');
  }

  /** swipes up until the element shows on a long screen; fails in plain words when the screen stops moving first */
  protected async scrollTo(selector: string, seconds: number, element = selector, most = 10): Promise<void> {
    if (await this.isPresent(selector, seconds)) return;
    const words = (s: ScreenSnapshot): string => s.nodes.map((n) => n.text || n.desc).join('|');
    for (let i = 0; i < most; i++) {
      const before = words(await this.look());
      await this.swipe('up', `Scroll to ${element}`);
      if (await this.isPresent(selector, 1)) return;
      if (words(await this.look()) === before) throw new Error(`${element} did not show after scrolling to the end`);
    }
    throw new Error(`${element} did not show after ${most} swipes`);
  }

  /** one finger swipe across the middle of the screen ('up' shows what is below) */
  protected async swipe(way: SwipeWay, element = `Swipe ${way}`): Promise<void> {
    this.say('swipe', element, `swipe ${way}`);
    await this.swipeOnly(way);
    this.picture();
  }

  /** one slow drag inside a list, said once per look */
  private async dragLine(from: [number, number], to: [number, number], ms: number, element?: string): Promise<void> {
    if (element) this.say('swipe', element, 'server list');
    await this.shell('input', 'swipe', ...[...from, ...to, ms].map(String));
  }

  /** the swipe itself, said by its caller (a harder look is no step of the case) */
  private async swipeOnly(way: SwipeWay): Promise<void> {
    const [w, h] = (await this.look()).size();
    await this.shell('input', 'swipe', ...swipeLine(way, w, h).map(String), String(SWIPE_MS));
  }

  /** the screen stopped moving: two reads in a row the same (at most SETTLE_SECONDS) */
  private async settle(): Promise<void> {
    let before = '';
    await this.lookUntil((s) => { const now = s.nodes.map((n) => `${n.id}|${n.text || n.desc}`).join('\n'); const same = now === before; before = now; return same; }, SETTLE_SECONDS);
  }

  /**
   * a date field set to the step's day - {today+N} worked out from the phone's own day at run time, never
   * a fixed date - through its calendar (month arrows to the day, its cell, confirm); the field must then show that day
   */
  protected async pickDate(selector: string, seconds: number, value: string, element = selector): Promise<void> {
    const day = dayOf(value, (await this.shell('date', '+%F')).trim());
    await this.tap(selector, seconds, element);
    for (let i = 0; ; i++) {
      const s = await this.look();
      const cell = dayCell(s, day), arrow = cell ? undefined : monthArrow(s, day);
      const node = cell ?? arrow;
      if (!node || i > MAX_MONTHS) throw new Error(`Expected: the day ${day} in the date picker / Actual: the picker does not show it`);
      await this.tapAt(Math.round((node.bounds[0] + node.bounds[2]) / 2), Math.round((node.bounds[1] + node.bounds[3]) / 2), cell ? day : 'Next / previous month');
      if (cell) break;
    }
    const ok = (await this.look()).nodes.find((n) => CONFIRM.test((n.text || n.desc).trim()));
    if (ok) await this.tapAt(Math.round((ok.bounds[0] + ok.bounds[2]) / 2), Math.round((ok.bounds[1] + ok.bounds[3]) / 2), ok.text || ok.desc);
    const shown = await this.valueOf(selector, seconds);
    if (!showsDay(shown, day)) throw new Error(`Expected: ${element} shows ${day} / Actual: it shows "${shown}"`);
  }

  /** press and hold 1 s; passes only when something new shows (its menu) */
  protected async longPress(selector: string, seconds: number, element = selector): Promise<void> {
    let before = new Set<string>(); // the screen the element was found on, never one still loading
    const [x, y] = await this.sayAt('click', element, selector, seconds, (s) => { before = new Set(s ? shownKeys(s) : []); return {} as ValueFields; });
    await this.shell('input', 'swipe', String(x), String(y), String(x), String(y), HOLD_MS);
    this.picture();
    if (!(await this.lookUntil((s) => shownKeys(s).some((k) => !before.has(k)), SETTLE_SECONDS)))
      throw new Error(`Expected: a menu after pressing and holding ${element} / Actual: nothing new showed`);
  }

  /** a switch or box set on / off - already so = not pressed; its end state read back */
  protected async setSwitch(selector: string, on: boolean, seconds: number, element = selector): Promise<void> { // the web helper's order
    const now = (await this.lookUntil((s) => s.checked(selector) !== undefined, seconds))?.checked(selector);
    if (now === on) return this.say('click', `${element} - already ${on ? 'on' : 'off'}`, selector);
    await this.tap(selector, seconds, element);
    if (!(await this.lookUntil((s) => s.checked(selector) === on, SETTLE_SECONDS)))
      throw new Error(`Expected: ${element} is ${on ? 'on' : 'off'} / Actual: it stayed ${on ? 'off' : 'on'}`);
  }

  /**
   * the list that scrolls around the named element (the list itself, or the row's list) pulled
   * down from its own top; a list scrolled down is dragged to its top first - the drag that moves nothing
   * is the pull, never Passed by only scrolling back up
   */
  protected async pullToRefresh(listSelector: string, seconds: number, element = listSelector): Promise<void> {
    const s = await this.lookUntil((x) => x.has(listSelector), seconds);
    const box = s?.scrollArea(listSelector);
    this.say('swipe', `Pull ${element} down to refresh`, listSelector, s?.mark(listSelector) ?? {});
    if (!s) throw new Error(notShownWords(element, seconds));
    if (!box) throw new Error(`Expected: a list to pull down at ${element} / Actual: nothing on the screen scrolls there`);
    const [x, h] = [Math.round((box[0] + box[2]) / 2), box[3] - box[1]];
    for (let i = 0, was = s.firstRow(box); i < PULLS; i++) {
      await this.shell('input', 'swipe', String(x), String(box[1] + Math.round(h * 0.05)), String(x), String(box[1] + Math.round(h * 0.6)), '600');
      await this.settle();
      const now = (await this.look()).firstRow(box);
      if (now === was) return this.picture();
      was = now;
    }
    this.picture();
    throw new Error(`Expected: ${element} pulled down from its top / Actual: it still scrolled up after ${PULLS} drags - its top was not reached`);
  }

  /** the field emptied and read back empty - a password box is emptied, never read or typed */
  protected async clearField(selector: string, seconds: number, element = selector): Promise<void> {
    const [x, y] = await this.sayAt('type', element, selector, seconds, { v: '' });
    await this.shell('input', 'tap', String(x), String(y));
    for (const command of clearCommands(clearCount((await this.look()).field(selector)))) await this.shell(...command);
    this.picture();
    const field = (await this.look()).field(selector); // the box's own hint, never a label with the same words
    if (field && !field.password && field.text && field.text !== (field.hint ?? ''))
      throw new Error(`Expected: ${element} empty / Actual: it still holds "${field.text}"`);
  }

  /** the app closed and opened again (fresh) or brought back to the front, its own screen checked */
  protected async restartApp(fresh = true): Promise<void> {
    const appId = testData.mobile().appPackage;
    const call = (command: string, args: Record<string, unknown>) => onPhone(() => this.phone.execute(command, args));
    this.say('click', fresh ? 'Restart the app' : 'Bring the app back', appId);
    await (fresh ? reopenApp(call, appId) : call('mobile: activateApp', { appId }));
    const shown = await waitFor(async () => Number(await call('mobile: queryAppState', { appId })) === 4,
      { maxMs: 10_000, everyMs: LOOK_EVERY_MS, stopOn: phoneGoneError });
    await this.settle();
    this.picture();
    if (!shown) throw new Error(`Expected: the app's first screen / Actual: another screen shows`);
  }

  /** the phone's Back key */
  protected async back(element = 'Back'): Promise<void> {
    this.say('back', element, 'Back key');
    await this.shell('input', 'keyevent', 'KEYCODE_BACK');
    this.picture();
  }

  /** one `adb shell` command on the phone (Appium allows it: uiautomator2:adb_shell); plain words when the phone is gone */
  protected readonly shell = async (...args: string[]): Promise<string> =>
    String((await onPhone(() => this.phone.execute('mobile: shell', { command: args[0], args: args.slice(1) }))) ?? '');

  /**
   * waits for the element, then says the step with the element's box (the run page marks it like a web
   * step - a box and a tap mark); the step is said even when the element never shows, then fails in plain words. Not
   * shown within its wait = step help first (lookWithHelp), as a stuck web step
   */
  private async sayAt(action: string, element: string, selector: string, seconds: number,
    value: ValueFields | Record<string, never> | ((s?: ScreenSnapshot) => ValueFields) = {}): Promise<[number, number]> {
    const stack = new Error().stack; // the screen's step that called, before the first wait
    const look = (n: number): Promise<ScreenSnapshot | undefined> =>
      lookPastQuestions((match, k) => this.lookUntil(match, k), (xy, seen) => this.allowQuestion(xy, seen), selector, n, (p) => this.closePopup(p));
    const harder = (): Promise<ScreenSnapshot | undefined> =>
      lookHarder({ settle: () => this.settle(), look: () => this.look(), swipeUp: () => this.swipeOnly('up') }, selector);
    const { screen: s, fail } = await lookWithHelp(look, this.aid,
      { screen: this.constructor.name, element, selector, action, seconds, stack }, harder);
    const at = s?.middle(selector);
    const healed = this.healed(action, s, selector, element);
    this.say(action, element, selector, { ...(typeof value === 'function' ? value(s) : value), ...(at ? s?.mark(selector) : {}) });
    if (!at) throw fail ?? new Error(notShownWords(element, seconds));
    healed();
    return at;
  }

  /** a tap's renamed control by a rule in code - done after the step is said: the warning, or Failed */
  private healed(action: string, s: ScreenSnapshot | undefined, selector: string, element: string): () => void {
    const test = testTitle();
    try {
      const h = action === 'click' && s ? labelHeal(s, selector, element, PhoneActions.heals.get(test) ?? 0) : undefined;
      return () => {
        if (!h) return;
        PhoneActions.heals.set(test, (PhoneActions.heals.get(test) ?? 0) + 1);
        emit('warn', { text: h.warning });
      };
    } catch (e) {
      return () => { throw e; };
    }
  }

  /** heals so far per case (at most MAX_HEALS) */
  private static readonly heals = new Map<string, number>();

  /** Android's permission question answered "allow", said as its own step on the run page */
  private async allowQuestion([x, y]: [number, number], seen: ScreenSnapshot): Promise<void> {
    this.say('click', "Allow (Android's permission question)", 'Android permission question');
    await this.shell('input', 'tap', String(x), String(y));
    this.picture();
    popupNote(popupKind(questionWords(seen)), true, "Allow (Android's permission question)"); // a warning, never a failure
  }

  /** a known pop-up (rate / update the app) closed with its own button; the note lands on the step it blocked
   *  (the step is said after its look, so it takes the next number) - no row of its own */
  private async closePopup(p: KnownPopup): Promise<void> {
    await this.shell('input', 'tap', String(p.at[0]), String(p.at[1]));
    popupNote(p.name, true, `${p.button} (${p.name} pop-up)`, 'closed', currentStep() + 1);
  }

  /** the live view's picture of the step just done (one every 600 ms at most; the test never waits for it) */
  private picture(): void {
    PhoneActions.picture(this.phone);
  }

  /**
   * the phone's picture for the step just done or a check just made - every one, never skipped: the film's
   * next picture, else (no film) a screenshot
   */
  static picture(phone: Phone): void {
    if (!liveFrames.on()) return;
    const step = currentStep();
    if (PhoneFilm.current?.stepPicture(step)) return;
    void phone.takeScreenshot().then((png) => liveFrames.add(Buffer.from(png, 'base64'), step, 'png', true, true), () => undefined);
  }

  private say(action: string, element: string, selector: string, value: Record<string, unknown> = {}): void {
    savedAnswers.phoneStep(action === 'type' ? String(value.v ?? '') : '', `${element} ${selector}`);
    const n = nextStep();
    emit('step', { n, a: action, e: element, l: selector.slice(0, 160), ...value });
    PhoneFilm.current?.atStep(n);
  }
}
