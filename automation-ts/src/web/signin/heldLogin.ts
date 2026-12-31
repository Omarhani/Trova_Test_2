import * as fs from 'node:fs';
import * as path from 'node:path';

/** which login the run's one browser holds now - a file, because the blocks run in worker processes one after another */
const HOLDS = path.resolve(__dirname, '..', '..', '..', 'target', `browser-login-${process.env.TROVA_RUN_ID?.trim() || 'local'}.txt`);
/** the login the first browser holds while a round is in the new one */
const FIRST = HOLDS.replace(/\.txt$/, '-first.txt');

export function heldLogin(): string {
  try { return fs.readFileSync(HOLDS, 'utf8'); } catch { return ''; }
}

export function holdLogin(login: string): void {
  fs.mkdirSync(path.dirname(HOLDS), { recursive: true });
  fs.writeFileSync(HOLDS, login, 'utf8');
}

/** the new browser is in use from now on: it holds no login yet, and what the first one holds is kept */
export function leaveFirst(): void {
  fs.mkdirSync(path.dirname(HOLDS), { recursive: true });
  fs.writeFileSync(FIRST, heldLogin(), 'utf8');
  forgetHeld();
}

/** the round goes on in the first browser, with the login it held */
export function backInFirst(): void {
  forgetHeld();
  if (fs.existsSync(FIRST)) fs.renameSync(FIRST, HOLDS);
}

/** a new browser holds no login yet */
export function forgetHeld(): void {
  fs.rmSync(HOLDS, { force: true });
}
