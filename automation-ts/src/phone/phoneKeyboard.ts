import * as fs from 'node:fs';
import * as path from 'node:path';
import { waitFor } from '../core/dynamicWait';

/**
 * The phone's on-screen keyboard is off while the run uses the phone (Appium Settings' empty keyboard, the one Appium's
 * hideKeyboard uses) and the user's own keyboard comes back after. The user's keyboard is written down per phone first,
 * so a run that died leaves it noted: the next session on that phone keeps it and puts it back at its end. A phone
 * without Appium Settings, with no keyboard set, or already kept off by the computer that runs the tests stays as it is.
 */
export const EMPTY_IME = 'io.appium.settings/.EmptyIME';
const APPIUM = 'io.appium.settings/';
const CUT = '--trova-cut--';
const CURRENT = ['settings', 'get', 'secure', 'default_input_method'];

/** one `adb shell` line on the phone (';' joins commands); its output */
export type KeyboardShell = (...args: string[]) => Promise<string>;

/** where the user's own keyboard of one phone is written down */
export interface KeyboardNote {
  read(): { ime: string; emptyWasOn: boolean } | undefined;
  write(ime: string, emptyWasOn: boolean): void;
  forget(): void;
}

const appium = (ime: string): boolean => ime.startsWith(APPIUM);
const lines = (text: string): string[] => text.split(/\r?\n/).map((s) => s.trim()).filter((s) => s.includes('/'));
const lastLine = (text: string): string => String(text ?? '').trim().split(/\r?\n/).pop()?.trim() ?? '';

/** turns the keyboard off; true when it is off now and the user's own one is written down */
export async function keyboardOff(shell: KeyboardShell, note: KeyboardNote): Promise<boolean> {
  const look = String(await shell(...CURRENT, ';', 'echo', CUT, ';', 'ime', 'list', '-s', ';', 'echo', CUT, ';', 'ime', 'list', '-a', '-s')).split(CUT);
  if (look.length < 3 || !lines(look[2]).includes(EMPTY_IME)) return false; // no Appium Settings: as it was
  const current = lastLine(look[0]);
  const kept = note.read();
  const own = appium(current) ? kept?.ime : current; // Appium's in use and nothing noted: the computer that runs the tests holds it
  if (!own || own === 'null') return false;
  note.write(own, kept ? kept.emptyWasOn : lines(look[1]).includes(EMPTY_IME));
  const answer = await shell('ime', 'enable', EMPTY_IME, ';', 'ime', 'set', EMPTY_IME, ';', ...CURRENT);
  if (lastLine(answer) === EMPTY_IME
    || await waitFor(async () => lastLine(await shell(...CURRENT)) === EMPTY_IME, { maxMs: 1000, everyMs: 100 })) return true;
  await keyboardBack(shell, note);
  return false;
}

/** puts the user's own keyboard back; true when back (or nothing was off) - else noted for the next session */
export async function keyboardBack(shell: KeyboardShell, note: KeyboardNote): Promise<boolean> {
  const kept = note.read();
  if (!kept) return true;
  const disable = kept.emptyWasOn ? [] : ['ime', 'disable', EMPTY_IME, ';'];
  if (lastLine(await shell('ime', 'set', kept.ime, ';', ...disable, ...CURRENT)) !== kept.ime) return fallBack(shell, note, kept.ime, disable);
  note.forget();
  return true;
}

/** the noted keyboard was uninstalled meanwhile: the first other of the user's (enabled first) comes back, the note goes */
async function fallBack(shell: KeyboardShell, note: KeyboardNote, noted: string, disable: string[]): Promise<boolean> {
  const [enabled, all] = String(await shell('ime', 'list', '-s', ';', 'echo', CUT, ';', 'ime', 'list', '-a', '-s')).split(CUT);
  if (all === undefined || !lines(all).length || lines(all).includes(noted)) return false; // still there or no answer: next session
  const other = [...lines(enabled), ...lines(all)].find((ime) => !appium(ime));
  if (other && lastLine(await shell('ime', 'enable', other, ';', 'ime', 'set', other, ';', ...disable, ...CURRENT)) !== other) return false;
  note.forget();
  return true;
}

/** the keyboard shows on the phone now (its window is up and shows its keys) */
async function keyboardShown(shell: KeyboardShell): Promise<boolean> {
  const out = String(await shell('dumpsys', 'input_method'));
  if (!/\bmInputShown=true\b/.test(out)) return false;
  const view = /\bmIsInputViewShown=(\w+)/.exec(out);
  return !view || view[1] === 'true';
}

/**
 * after typing the keyboard goes away when it is still up (a phone without Appium Settings keeps the user's own):
 * Escape, one more try when it stays - never Back, which leaves the screen in many apps. Never fails the step.
 */
export async function keyboardDown(shell: KeyboardShell): Promise<void> {
  const TRIES = 2;
  for (let i = 0; i < TRIES; i++) {
    if (!(await keyboardShown(shell))) return;
    await shell('input', 'keyevent', '111');
    if (await waitFor(async () => !(await keyboardShown(shell)), { maxMs: 1000, everyMs: 200 })) return;
  }
}

/** the note of one phone in the project's target folder */
export function keyboardNote(dir: string, phone: string): KeyboardNote {
  const file = path.join(dir, `phone-keyboard-${phone.replace(/[^\w.-]/g, '_')}.txt`);
  return {
    read: () => {
      try {
        const [ime, flag] = fs.readFileSync(file, 'utf8').split(/\r?\n/);
        return ime?.trim() ? { ime: ime.trim(), emptyWasOn: flag?.trim() === 'empty-was-on' } : undefined;
      } catch {
        return undefined;
      }
    },
    write: (ime, emptyWasOn) => {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(file, `${ime}\n${emptyWasOn ? 'empty-was-on' : 'empty-was-off'}\n`);
    },
    forget: () => fs.rmSync(file, { force: true }),
  };
}
