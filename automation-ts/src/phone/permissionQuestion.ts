import { knownPopup, KnownPopup, ownsPopup } from './knownPopups';
import { testTitle } from '../run/aiHelp/stuckAt';
import { popupKind, questionWords } from './optionalPopup';
import { readLocator } from './phoneLocator';
import { ScreenSnapshot } from './screenSnapshot';

/** Android's own permission question: its allow buttons, best first (while the app is used, only this time, allow) */
const ALLOW = ['permission_allow_foreground_only_button', 'permission_allow_one_time_button', 'permission_allow_button']
  .map((id) => `//android.widget.Button[@resource-id='${id}']`);

/** at most this many questions answered for one step (location may ask twice: precise, then while the app is used) */
const MAX_ANSWERS = 3;

/** a step that acts on the question itself (allow, deny) is never answered for it */
const OWN_QUESTION = /permission/i;

/** Android's question's own parts (its message and buttons) carry these ids */
const ON_QUESTION = /^permission_/;

/** the step's control is on the question itself ("While using the app") - the step taps it, never answered for it */
function onQuestion(s: ScreenSnapshot, selector: string): boolean {
  const match = readLocator(selector);
  return s.nodes.some((n) => ON_QUESTION.test(n.id) && match(n));
}

/** where the question's allow button is, or undefined when Android asks nothing */
export function allowAt(s: ScreenSnapshot): [number, number] | undefined {
  for (const button of ALLOW) {
    const at = s.middle(button);
    if (at) return at;
  }
  return undefined;
}

/** the steps on Android's question that found none at their turn, by case: their own answer is used when it comes later */
const missed = new Map<string, { selector: string; kind: string }[]>();

export function noteMissed(test: string, selector: string, kind: string): void {
  missed.set(test, [...(missed.get(test) ?? []), { selector, kind }]);
}

/** a step's answer that is not a plain allow: only this time, all the time, don't allow */
const OTHER_ANSWER = /permission_(deny|no_|allow_(one_time|always))|(don.?t|not|never) allow|\bdeny\b|this time|all the time|عدم السماح|لا (أ|ا|ت)سمح|هذه المرة|طوال الوقت/i;
/** a plain allow, by its id or its own words; any other wording is not known, so never allowed for it */
const PLAIN_ALLOW = /permission_allow_(foreground_only_)?button|["'](allow|while using[^"']*|السماح|سماح|(أثناء|عند) (ال)?استخدام[^"']*)["']/i;
/** "allow" is also a part of the refuse button's words and of the question, so a plain allow is the question's own allow button */
const plainAllow = (selector: string): boolean => PLAIN_ALLOW.test(selector) && !OTHER_ANSWER.test(selector);
const missedFor = (s: ScreenSnapshot, test: string): { selector: string; kind: string }[] => {
  const asked = popupKind(questionWords(s));
  return (missed.get(test) ?? []).filter((m) => m.kind === asked || m.kind === 'permission');
};

/** the button an earlier step of this case learned for the question on this screen; none, or two that differ = undefined */
export function lateAnswer(s: ScreenSnapshot, test: string): [number, number] | undefined {
  const at = missedFor(s, test).map((m) => (plainAllow(m.selector) ? allowAt(s) : s.middle(m.selector))).filter((m): m is [number, number] => m !== undefined);
  return at.every((m) => String(m) === String(at[0])) ? at[0] : undefined;
}

/** an earlier step does not surely answer this question with allow, and its button is not here: never answered for it */
const heldBack = (s: ScreenSnapshot, test: string): boolean => !lateAnswer(s, test) && missedFor(s, test).some((m) => !plainAllow(m.selector));

type LookUntil = (match: (s: ScreenSnapshot) => boolean, seconds: number) => Promise<ScreenSnapshot | undefined>;
/** answers the question at this point; s = the screen it was seen on (its words name the permission) */
type Allow = (at: [number, number], s: ScreenSnapshot) => Promise<void>;
/** closes a known pop-up (rate / update the app) with its own close button */
type Close = (p: KnownPopup) => Promise<void>;

/**
 * Android's own permission question (location) covered the app and the step waited for an element
 * under it. A known step, no assistant needed: while Android asks, the question is answered "allow" as a person would and the
 * step looks on within its own wait (at most 3 answers). The screen with the element, else undefined.
 * a known pop-up (rate / update the app) over the app is closed the same way, by code (close given).
 */
export async function lookPastQuestions(lookUntil: LookUntil, allow: Allow,
                                        selector: string, seconds: number, close?: Close, test = testTitle()): Promise<ScreenSnapshot | undefined> {
  const until = Date.now() + seconds * 1000;
  const answers = OWN_QUESTION.test(selector) ? 0 : MAX_ANSWERS;
  for (let answered = 0; ; answered += 1) {
    const asks = answered < answers;
    const popup = (x: ScreenSnapshot) => (asks && close && !ownsPopup(x, selector) ? knownPopup(x) : undefined); // the step's own pop-up: it taps it
    const s = await lookUntil((x) => x.has(selector) || (asks && allowAt(x) !== undefined) || popup(x) !== undefined, Math.max(0, (until - Date.now()) / 1000));
    if (!s) return undefined;
    const known = popup(s);
    if (known && close) { await close(known); continue; } // the pop-up is modal: closed first, as Android's question
    const inTheWay = asks && !onQuestion(s, selector) && allowAt(s) !== undefined;
    if (inTheWay && heldBack(s, test)) return undefined; // the step fails as not shown: a refusal is never answered with allow
    const at = inTheWay ? lateAnswer(s, test) ?? allowAt(s) : undefined; // the question is modal: answered first, even over an element listed under it
    if (!at) return s;
    await allow(at, s);
  }
}
