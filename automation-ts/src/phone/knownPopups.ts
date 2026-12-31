import { readLocator } from './phoneLocator';
import { ScreenNode, ScreenSnapshot } from './screenSnapshot';

/**
 * a known pop-up in the way of a step - "rate the app", "update the app" - is closed by code with its own close
 * button (never Update or Rate now).
 * Its words and buttons are read from the dialog only, never from the app's screen under it.
 */
/** a pop-up's own close words (English and Arabic phones) - an "update the app" pop-up only by its "not now" words */
const LATER = 'not now|later|maybe later|remind me later|no,? thanks|skip|ليس الآن|ليس الان|لاحقًا|لاحقا|ذكرني لاحقًا|ذكرني لاحقا|لا،? شكرًا|لا شكرا|تخطي';
const CLOSE = new RegExp(`^(${LATER}|close|cancel|إغلاق|اغلاق|إلغاء)$`, 'i');
const KNOWN = [
  { name: 'Rate the app', words: /\brate (this |the |our )?app\b|\brate us\b|\benjoying\b|قيّم التطبيق|قيم التطبيق|تقييم التطبيق/i, close: CLOSE },
  { name: 'Update the app', words: /\bupdate (is )?(available|the app|required|now)\b|\bnew version\b|تحديث التطبيق|تحديث متاح|إصدار جديد|اصدار جديد/i,
    close: new RegExp(`^(${LATER})$`, 'i') },
];
/** the parts of a dialog over the app: Android's own dialog ids, a Google Play pop-up, a dialog window */
const PARTS = /(^|:id\/)(alertTitle|parentPanel|buttonPanel|button[123])$/;
/** a Flutter dialog has none of those - its modal barrier (the dimmed screen behind it) says "Dismiss" */
const BARRIER = /^(dismiss|رفض|تجاهل|إغلاق|اغلاق)$/i;
/** a step's own words about the pop-up (its buttons): it is not closed for the step then */
const OWN = /^(rate( now)?|update( now)?|قيّم|تحديث)$/i;

const words = (n: ScreenNode) => `${n.text || ''} ${n.desc || ''}`.trim();
const middle = (n: ScreenNode): [number, number] => [Math.round((n.bounds[0] + n.bounds[2]) / 2), Math.round((n.bounds[1] + n.bounds[3]) / 2)];
const sign = (n: ScreenNode) => PARTS.test(n.id) || n.pkg === 'com.android.vending' || /Dialog/.test(n.cls);

/** Flutter's barrier: no text, "Dismiss", over most of the screen; -1 = none */
function barrierAt(all: ScreenNode[]): number {
  const right = Math.max(0, ...all.map((n) => n.bounds[2])), low = Math.max(0, ...all.map((n) => n.bounds[3]));
  return all.findIndex((n) => !n.text && BARRIER.test((n.desc || '').trim())
    && n.bounds[2] - n.bounds[0] >= right * 0.9 && n.bounds[3] - n.bounds[1] >= low * 0.5);
}

/** the dialog's own nodes (its words, its buttons), or undefined when no dialog shows */
function dialogOf(s: ScreenSnapshot): ScreenNode[] | undefined {
  const b = barrierAt(s.nodes);
  if (b >= 0) { const over = s.nodes.slice(b + 1); return over.length ? over : undefined; } // Flutter draws the dialog after its barrier
  const signs = s.nodes.filter(sign);
  if (!signs.length) return undefined;
  const box = [Math.min(...signs.map((n) => n.bounds[0])), Math.min(...signs.map((n) => n.bounds[1])),
    Math.max(...signs.map((n) => n.bounds[2])), Math.max(...signs.map((n) => n.bounds[3]))];
  return s.nodes.filter((n) => sign(n) || (n.bounds[0] >= box[0] && n.bounds[1] >= box[1] && n.bounds[2] <= box[2] && n.bounds[3] <= box[3]));
}

/** a known pop-up on this screen: its name, its close button's words and where to tap it */
export interface KnownPopup { name: string; button: string; at: [number, number] }

/** the known pop-up on this screen, or undefined */
export function knownPopup(s: ScreenSnapshot): KnownPopup | undefined {
  const d = dialogOf(s);
  if (!d) return undefined;
  const said = d.map(words).join(' | ');
  const kind = KNOWN.find((k) => k.words.test(said));
  const button = kind && d.find((n) => kind.close.test(words(n)));
  return kind && button ? { name: kind.name, button: words(button), at: middle(button) } : undefined;
}

/**
 * the step is about the pop-up itself - its control sits on the pop-up,
 * or its words are the pop-up's own (Not now, Rate now, Update) - so the step taps it, it is never closed first.
 */
export function ownsPopup(s: ScreenSnapshot, selector: string): boolean {
  const said = [...selector.matchAll(/'([^']+)'|"([^"]+)"/g)].map((m) => (m[1] ?? m[2]).trim());
  if (said.some((w) => CLOSE.test(w) || OWN.test(w) || KNOWN.some((k) => k.words.test(w)))) return true;
  const d = dialogOf(s);
  if (!d) return false;
  try { const match = readLocator(selector); return d.some((n) => match(n)); } catch { return false; }
}
