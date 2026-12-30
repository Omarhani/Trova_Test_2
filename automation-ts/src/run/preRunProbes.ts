import { execFile } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { needsPhone } from '../phone/appiumServer';
import { appiumAddress } from '../phone/phoneSession';
import { BrowserLook } from '../signin/browserSignIn';
import { browserSignIns } from '../signin/browserSignInFile';
import { asObject, asText, section } from './runDataFile';
import { phoneStateIn, wakeAndClear } from './phoneReady';
import { PreRunDeps } from './preRunCheck';
import { sideLogins } from './sideLogin';
import { SuitePlan } from './suitePlan';
import { testData } from './testData';

/** adb of the Android tools the platform gave the run (ANDROID_HOME / ANDROID_SDK_ROOT), else the one on the PATH; '' = none */
export function adbPath(env: NodeJS.ProcessEnv = process.env, exists: (f: string) => boolean = fs.existsSync): string {
  for (const sdk of [env.ANDROID_HOME, env.ANDROID_SDK_ROOT]) {
    if (!sdk?.trim()) continue;
    const adb = path.join(sdk.trim(), 'platform-tools', process.platform === 'win32' ? 'adb.exe' : 'adb');
    if (exists(adb)) return adb;
  }
  return 'adb';
}

function adb(args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(adbPath(), args, { timeout: 5_000, windowsHide: true }, (e, out) => (e ? reject(e) : resolve(String(out))));
  });
}

/** connected, awake and unlocked, with no leftover system pop-up (a code lock is not unlocked) */
async function phoneReady(): Promise<string | null> {
  let devices: string;
  try {
    devices = await adb(['devices']);
  } catch {
    return null; // no adb here: the phone server says it at the first phone case
  }
  const udid = process.env.TROVA_UDID?.trim() ?? '';
  const state = phoneStateIn(devices, udid);
  if (state) return state;
  const on = udid ? ['-s', udid] : [];
  return wakeAndClear((args) => adb([...on, 'shell', ...args]));
}

async function answers(url: string, ms: number): Promise<string | null> {
  try {
    await fetch(url, { method: 'GET', signal: AbortSignal.timeout(ms) });
    return null;
  } catch (e) {
    const cause = (e as { cause?: { code?: string } }).cause?.code ?? (e instanceof Error ? e.name : '');
    return cause ? String(cause) : 'no answer';
  }
}

async function appiumUp(): Promise<string | null> {
  const a = appiumAddress();
  const why = await answers(`http://${a.hostname}:${a.port}${a.path.replace(/\/$/, '')}/status`, 3_000);
  return why ? `The phone server (Appium) does not answer on ${a.hostname}:${a.port} (${why})` : null;
}

async function appUp(): Promise<string | null> {
  const url = testData.apiUrl() || testData.webUrl();
  if (!url) return null; // no address: the first case says which one to add
  const why = await answers(url, 6_000);
  return why ? `The app's server (${new URL(url).host}) could not be reached from this computer (${why}) - check the network or the environment's address` : null;
}

/** the logins the suite signs in as on the web: every block's webSignedInAs or signedInAs, else the run's login */
function webLogins(plan: SuitePlan): string[] {
  const named = sideLogins('web', plan.blocks.map((b) => b.params));
  const forced = process.env.TROVA_LOGIN?.trim();
  let run = '';
  try {
    run = asText(asObject(section('run')).login);
  } catch {
    run = ''; // no run file: nothing to look at
  }
  return [...named, ...(forced ? [forced] : []), ...(run ? [run] : [])];
}

/** the saved sign-in, or none when the run's data cannot say which environment this is */
function lookSafely(login: string): BrowserLook {
  try {
    return browserSignIns.look(login);
  } catch {
    return { kind: 'none' };
  }
}

/** the real computer behind the pre-run check */
export function preRunDeps(plan: SuitePlan): PreRunDeps {
  return {
    webLogins: webLogins(plan), needsPhone: needsPhone(plan),
    look: (login) => lookSafely(login), phone: phoneReady, appium: appiumUp, app: appUp, now: () => Date.now(),
  };
}
