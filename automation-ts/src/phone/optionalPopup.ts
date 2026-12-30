import { emit } from '../report/liveEvents';
import { currentStep } from '../report/stepNumbers';
import { ScreenSnapshot } from './screenSnapshot';

/** Android's own permission question: its buttons (allow, allow once, while using, deny) live in the permission controller */
const SYSTEM_POPUP = /permission_(allow|deny)|permissioncontroller/i;

/** the most a step waits for a pop-up that may not come */
const POPUP_SECONDS = 3;

/** the kinds of permission Android asks for, as a tester says them; anything else is "permission" */
const KINDS: [RegExp, string][] = [
  [/location|موقع/i, 'location'],
  [/notification|إشعار|اشعار/i, 'notifications'],
  [/camera|pictures|record video|كاميرا|التقاط صور/i, 'camera'],
  [/microphone|record audio|ميكروفون|تسجيل الصوت/i, 'microphone'],
  [/contacts|جهات الاتصال/i, 'contacts'],
  [/photos|media|files|storage|صور|وسائط|ملفات|مساحة التخزين/i, 'photos and files'],
  [/calendar|تقويم/i, 'calendar'],
  [/nearby|bluetooth|بلوتوث|الأجهزة القريبة/i, 'nearby devices'],
  [/call logs?|call history|سجل المكالمات/i, 'call history'],
  [/phone calls|المكالمات/i, 'phone calls'],
  [/\bsms\b|text messages?|الرسائل القصيرة|رسائل sms/i, 'text messages'],
  [/physical activit|النشاط البدني/i, 'physical activity'],
  [/music|موسيقى/i, 'music'],
  [/\bsensors?\b|heart rate|مستشعر/i, 'body sensors'],
];

/**
 * a step on Android's own permission question is optional - the question
 * may or may not appear (the app may already have the permission), and that never decides a case by itself.
 */
export function systemPopup(selector: string): boolean {
  return SYSTEM_POPUP.test(selector);
}

/** a pop-up step waits its own time, never more than 3 s */
export function optionalPopupSeconds(seconds: number): number {
  return Math.min(seconds, POPUP_SECONDS);
}

/** the permission in plain words, from the step's name or the question's own words */
export function popupKind(words: string): string {
  return KINDS.find(([re]) => re.test(words))?.[1] ?? 'permission';
}

/** the question's own words on this screen without the app's name, which may be a kind itself ("Allow Calendar to ..."), or '' */
export function questionWords(s: ScreenSnapshot): string {
  const message = s.nodes.find((n) => /permission_message/.test(n.id));
  return (message ? message.text || message.desc : '').replace(/^\s*allow\s.+?\sto\s/i, '').replace(/^.*?السماح\s+ل.*?\s(?=ب)/, '');
}

/**
 * The run's warning (never a failure): the pop-up appeared and the platform allowed it, or it did not appear and its step was
 * skipped. The platform's run page shows it with "Handle it every time" and "Report a bug".
 * answer 'closed' = a known pop-up (rate / update the app) was closed by code; the step's fold says it, no warning.
 */
export function popupNote(popup: string, appeared: boolean, element = '', answer: 'allowed' | 'denied' | 'closed' = 'allowed',
                          n = currentStep()): void {
  emit('popup', { popup, appeared, answer, n, e: element });
}

/** how the step answers the question: its deny button = denied, any other = allowed */
export function answerOf(selector: string): 'allowed' | 'denied' {
  return /permission_deny/i.test(selector) ? 'denied' : 'allowed';
}
