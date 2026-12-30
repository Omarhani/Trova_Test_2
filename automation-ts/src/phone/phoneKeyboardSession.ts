import * as path from 'node:path';
import type { KeptPhone } from './keptPhone';
import { keyboardBack, keyboardDown, keyboardNote, keyboardOff, KeyboardShell } from './phoneKeyboard';
import type { Phone } from './phoneSession';

/** the phone keyboard (phoneKeyboard) around the run's phone sessions: off when one opens, back when one ends */
const TARGET = path.resolve(__dirname, '..', '..', 'target');

/** the phone of a session, by what Appium answered (one note per phone) */
function phoneId(caps: Record<string, unknown> | undefined): string {
  const id = caps?.deviceUDID ?? caps?.['appium:udid'] ?? caps?.udid ?? process.env.TROVA_UDID;
  return String(id ?? 'phone').trim() || 'phone';
}

const noteOf = (caps: unknown) => keyboardNote(TARGET, phoneId(caps as Record<string, unknown>));

function shellOf(phone: Phone): KeyboardShell {
  return async (...args) => String((await phone.execute('mobile: shell', { command: args[0], args: args.slice(1) })) ?? '');
}

/** a session's keyboard switch still going (by session id): only its end waits for it */
const switching = new Map<string, Promise<unknown>>();

/** inside a platform run, the computer that runs the tests already turned the keyboard off for the whole run */
const inTrovaRun = (): boolean => Boolean(process.env.TROVA_RUN_ID?.trim());

async function switched(sessionId: string): Promise<void> {
  await switching.get(sessionId);
  switching.delete(sessionId);
}

/** a session just opened: the keyboard off beside the start (never slower); never fails the run */
export function withKeyboardOff(phone: Phone): Phone {
  if (!inTrovaRun()) switching.set(phone.sessionId, keyboardOff(shellOf(phone), noteOf(phone.capabilities)).catch(() => false));
  return phone;
}

/** a session about to end: waits for its switch, then the user's keyboard back (kept noted when the phone does not answer) */
export async function keyboardBackOn(phone: Phone): Promise<void> {
  await switched(phone.sessionId);
  await keyboardBack(shellOf(phone), noteOf(phone.capabilities)).catch(() => false);
}

/** the run's end: the kept session's phone gets its keyboard back through Appium by the session's id */
export async function keyboardBackByAppium(base: string, kept: KeptPhone): Promise<void> {
  const shell: KeyboardShell = async (...args) => {
    const r = await fetch(`${base}/session/${encodeURIComponent(kept.sessionId)}/execute/sync`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({ script: 'mobile: shell', args: [{ command: args[0], args: args.slice(1) }] }),
    });
    return String(((await r.json()) as { value?: unknown }).value ?? '');
  };
  await switched(kept.sessionId);
  await keyboardBack(shell, noteOf(kept.capabilities)).catch(() => false);
}

/** after typing the keyboard goes away - no phone call when this session switched it off (no keyboard can be up) */
export async function keyboardDownOn(phone: Phone, shell: KeyboardShell): Promise<void> {
  if (await switching.get(phone.sessionId)) return;
  await keyboardDown(shell);
}
