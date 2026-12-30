import { execFile } from 'node:child_process';
import { attachmentPath } from '../web/attachments';
import { AppFilePhone, installedIn } from '../phone/appFileInstall';
import { adbPath } from './preRunProbes';

const INSTALL_MS = 240_000;

function adb(args: string[], ms: number): Promise<string> {
  const on = process.env.TROVA_UDID?.trim() ? ['-s', process.env.TROVA_UDID.trim()] : [];
  return new Promise((resolve) => {
    execFile(adbPath(), [...on, ...args], { timeout: ms, windowsHide: true }, (e, out, err) => resolve(`${String(out ?? '')}${String(err ?? '')}${e && !out ? e.message : ''}`));
  });
}

/** the run's phone through adb, for the app file install before the first phone case */
export function appFilePhone(): AppFilePhone {
  return {
    installed: async (pkg) => installedIn(await adb(['shell', 'dumpsys', 'package', pkg], 30_000), pkg),
    install: (file, over) => adb(over ? ['install', '-r', file] : ['install', file], INSTALL_MS),
    path: (name) => {
      try {
        return attachmentPath(name);
      } catch {
        return null;
      }
    },
  };
}
