import { freePort } from '../core/freePort';
import { testData } from '../run/testData';
import { keptPhoneFile, runIdNow } from './keptPhone';
import { BlockPhoneDeps, RunEndDeps } from './phoneForBlock';
import { onPhone } from './phoneGone';
import { freshApp, reopenApp } from './phoneReset';
import { keyboardBackByAppium, keyboardBackOn, withKeyboardOff } from './phoneKeyboardSession';
import { appiumAddress, attachPhone, openPhone, Phone } from './phoneSession';

/** the real phone, Appium and the run's kept-session file behind phoneForBlock; login and block: the test's own */
export function blockPhoneDeps(login = '', block = ''): BlockPhoneDeps {
  const runId = runIdNow();
  const keep = (phone: Phone, filmPort: number, user: string) => keptPhoneFile.save({
    runId, sessionId: phone.sessionId, filmPort, capabilities: phone.capabilities as Record<string, unknown>, login: user, block,
  });
  return {
    kept: () => keptPhoneFile.load(runId),
    attach: attachPhone,
    open: async (filmPort, keepAppData) => withKeyboardOff(await openPhone(filmPort, keepAppData)), // KAN-243: no on-screen keyboard
    freePort,
    save: (phone, filmPort) => keep(phone, filmPort, login),
    keepNoUser: (phone, filmPort) => keep(phone, filmPort, ''),
    forget: () => keptPhoneFile.forget(runId),
    reset: async (phone, keepAppData) => {
      const call = (command: string, args: Record<string, unknown>) => onPhone(() => phone.execute(command, args));
      const app = testData.mobile().appPackage;
      await (keepAppData ? reopenApp(call, app) : freshApp(call, app));
    },
    launch: async (phone) => {
      const appId = testData.mobile().appPackage;
      await onPhone(() => phone.execute('mobile: activateApp', { appId }));
    },
    end: async (phone: Phone) => {
      await keyboardBackOn(phone); // the user's own keyboard back before the session ends
      await phone.deleteSession().catch(() => undefined);
    },
  };
}

/** the run's end: its kept phone session closed on Appium by its id (the block processes are gone by then) */
export function runEndDeps(): RunEndDeps {
  const runId = runIdNow();
  return {
    kept: () => keptPhoneFile.load(runId),
    endKept: async (kept) => {
      const a = appiumAddress();
      const base = `http://${a.hostname}:${a.port}${a.path.replace(/\/$/, '')}`;
      await keyboardBackByAppium(base, kept);
      await fetch(`${base}/session/${encodeURIComponent(kept.sessionId)}`, { method: 'DELETE', signal: AbortSignal.timeout(15_000) });
    },
    forget: () => keptPhoneFile.forget(runId),
  };
}
