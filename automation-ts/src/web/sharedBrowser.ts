import { spawn } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { Browser, chromium, Page } from '@playwright/test';
import { freePort } from '../core/freePort';
import { emit } from '../report/liveEvents';
import { NEW_BROWSER_AT, NEW_BROWSER_COMES } from '../run/chainTries';
import { browserChoice, pickedBrowser } from './browserChoice';
import { cacheRoot, claimCache } from './browserCache';
import { stopBrowser } from './browserStop';
import { browserUp } from './browserUp';
import { chromeArgs, chromePath } from './chromePath';
import { openBrowser } from './signedInBrowser';
import { watchNetwork } from './networkFeed';
import { watchPageMessages } from './pageMessages';
import { backInFirst, forgetHeld, leaveFirst } from './signin/heldLogin';
import { RunBrowserOff, runBrowserOff } from './runBrowserOff';

/** where the run's one browser listens (set by the run's set-up, read by every block) */
export const SHARED = 'TROVA_BROWSER_CDP';
/** the run's one browser's process number (stopped by the first case that finds it frozen) */
export const SHARED_PID = 'TROVA_BROWSER_PID';
/** the same two of the new browser one round of a proof run starts in */
const NEW = NEW_BROWSER_AT, NEW_PID = 'TROVA_NEW_BROWSER_PID';

/** the window size of the run (TROVA_WINDOW_SIZE "1920x1080"), 1920 x 1080 otherwise */
export function viewport(): { width: number; height: number } {
  const m = /^(\d{3,4})x(\d{3,4})$/.exec(process.env.TROVA_WINDOW_SIZE ?? '');
  return m ? { width: Number(m[1]), height: Number(m[2]) } : { width: 1920, height: 1080 };
}

/**
 * The run's ONE browser for the whole suite (a browser, sign-in and first
 * page per block cost +3..7 s a block): started once before the first block with its DevTools address, which goes to
 * the run screen as the live Browser view ("cdp"). Gives back how to close it after the run.
 * newRound: a round of this proof run starts in a second, new browser; startNewBrowser starts it one round before.
 */
export async function startSharedBrowser(newRound = false): Promise<() => Promise<void>> {
  forgetHeld();
  runBrowserOff.forget(); // a new run: its browser not noted as stopped
  delete process.env[NEW_BROWSER_COMES];
  const choice = browserChoice(pickedBrowser());
  if (choice.engine !== 'chromium') return async () => undefined; // Firefox / Safari: each block opens its own
  const exe = chromePath(pickedBrowser(), process.platform, process.env, (f) => fs.existsSync(f));
  if (!exe) return async () => undefined; // no installed browser found: each block opens its own, as before
  const first = await launched(exe, choice.headless, SHARED, SHARED_PID, true);
  if (newRound) process.env[NEW_BROWSER_COMES] = 'yes'; // the sign-in is saved in the first round, before the new browser starts
  let second: Promise<() => Promise<void>> | undefined;
  startNew = newRound ? () => { second ??= launched(exe, choice.headless, NEW, NEW_PID, false).catch(() => async () => undefined); } : undefined;
  return async () => {
    startNew = undefined;
    await Promise.all([first(), second?.then((close) => close())]);
  };
}

let startNew: (() => void) | undefined;
/** the new browser of a proof run starts, once; not up in time = its round opens a browser of its own */
export const startNewBrowser = (): void => startNew?.();

/** one browser of the run; kept = with the downloads kept from earlier runs, and shown on the run screen once it is up */
async function launched(exe: string, headless: boolean, atName: string, pidName: string, kept: boolean): Promise<() => Promise<void>> {
  const port = await freePort();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'trova-browser-'));
  const cache = kept ? claimCache(cacheRoot()) : undefined;
  const chrome = spawn(exe, chromeArgs(port, profile, viewport(), headless, cache?.dir), { stdio: 'ignore', windowsHide: true });
  const at = `http://127.0.0.1:${port}`;
  process.env[atName] = at;
  if (chrome.pid) process.env[pidName] = String(chrome.pid);
  // the first block starts while the browser starts; the run screen gets it once up,
  // and a block waits for it when it joins - not up = that block says so in plain words
  let ending = false;
  const up = kept ? browserUp(at, 30_000, () => ending).then(() => { runBrowserOff.noteUp(); emit('cdp', { addr: `127.0.0.1:${port}` }); }, () => undefined) : undefined;
  return async () => {
    ending = true;
    await up; // its last look done: nothing open to the browser when it stops
    if (kept) emit('screen-off');
    await stopBrowser(chrome, { waitMs: 10_000, release: () => cache?.release(),
      removeProfile: () => fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3 }) });
  };
}

/** how a block reaches a browser - the real ones by default, others in its checks */
export interface JoinWays {
  up: (at: string, ms: number) => Promise<void>;
  connect: (at: string) => Promise<Browser>;
  open: () => Promise<Browser>;
  off: RunBrowserOff;
}

const JOIN: JoinWays = {
  up: (at, ms) => browserUp(at, ms),
  connect: (at) => chromium.connectOverCDP(at, { timeout: 15_000 }),
  open: () => openBrowser(),
  off: runBrowserOff,
};

/** a block's hold on the run's browser (a browser of its own when the run has none - a local try) */
export async function joinSharedBrowser(ways: JoinWays = JOIN, env: NodeJS.ProcessEnv = process.env): Promise<{ browser: Browser; own: boolean }> {
  const at = env[SHARED];
  if (!at) {
    forgetHeld();
    return { browser: await ways.open(), own: true };
  }
  if (ways.off.seen()) { // an earlier case found it frozen - no 25 s wait on it again
    forgetHeld();
    return { browser: await ways.open(), own: true };
  }
  try {
    await ways.up(at, 10_000);
    const browser = await ways.connect(at);
    ways.off.noteUp(); // it answered in this run - a later silence is a freeze
    return { browser, own: false };
  } catch {
    // the run's browser froze with the app's page - this block opens a browser of its own, signed in from the run's sign-in
    emit('log', { text: "The run's browser stopped answering - this part opened a browser of its own" });
    // only a browser that answered earlier and then stopped is noted and stopped; one still starting
    // (slow, not frozen) stays for the next case - this case alone opens its own, as before
    if (ways.off.wasUp()) ways.off.mark(env[SHARED_PID]);
    forgetHeld();
    return { browser: await ways.open(), own: true };
  }
}

/** the browser of a proof run's new round, with the run's saved sign-in and nothing else; the run has none = the block opens its own */
export function joinNewBrowser(ways: JoinWays = JOIN, env: NodeJS.ProcessEnv = process.env): Promise<{ browser: Browser; own: boolean }> {
  return joinSharedBrowser(ways, { [SHARED]: env[NEW], [SHARED_PID]: env[NEW_PID] });
}

/** the first page of the new browser: no login is in it yet, and the run screen shows it from now on */
export function firstPageOfNew(page: Pick<Page, 'url'>, env: NodeJS.ProcessEnv = process.env): void {
  if (/^https?:/.test(page.url())) return;
  leaveFirst();
  if (env[NEW]) emit('cdp', { addr: env[NEW].replace('http://', '') });
}

/** the tab of the run's first browser, when the app does not sign the new one in; undefined = that browser is gone */
export async function firstTabAgain(ways: JoinWays = JOIN, env: NodeJS.ProcessEnv = process.env): Promise<Page | undefined> {
  if (!env[SHARED] || ways.off.seen()) return undefined;
  const { browser, own } = await joinSharedBrowser(ways, env);
  if (own) {
    await browser.close();
    return undefined;
  }
  backInFirst();
  emit('cdp', { addr: env[SHARED].replace('http://', '') });
  return sharedTab(browser);
}

/** the run's one tab: kept from block to block, its calls and console watched for the run screen */
export async function sharedTab(browser: Browser): Promise<Page> {
  const context = browser.contexts()[0] ?? await browser.newContext();
  const page = context.pages()[0] ?? await context.newPage();
  await page.setViewportSize(viewport());
  watchNetwork(page);
  await watchPageMessages(page); // every message the page shows is kept with the case
  return page;
}
