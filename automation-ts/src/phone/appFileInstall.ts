/**
 * Before the first phone case: the environment's app file (Test Data > Attachments) is installed when the phone does not
 * have the app, and over an older one when the run says so - always as an update that keeps the app's data and sign-in.
 * Never removes an app, clears its data or puts an older version on: when the phone refuses, the run goes on with the
 * phone's version and says why.
 */

/** what the run's data says about the app file (filled by the platform from the file itself) */
export interface AppFileFacts {
  appPackage: string;
  file: string;
  filePackage: string;
  version: string;
  versionCode: number;
  installNewer: boolean;
}

/** the run's phone, through adb - fakes in the unit tests */
export interface AppFilePhone {
  /** the app on the phone: its version code and name; null = not installed */
  installed: (pkg: string) => Promise<{ code: number; name: string } | null>;
  /** adb install (over = keep the data: -r); what adb answered */
  install: (path: string, over: boolean) => Promise<string>;
  /** the file's full path in data/attachments; null = not on this computer */
  path: (name: string) => string | null;
}

/** null = nothing to say */
export async function installAppFile(f: AppFileFacts, phone: AppFilePhone): Promise<string | null> {
  if (!f.appPackage || !f.file || f.versionCode < 0 || f.filePackage !== f.appPackage) return null; // never another app
  const file = phone.path(f.file);
  if (!file) return null;
  const on = await phone.installed(f.appPackage);
  if (!on) return outcome(await phone.install(file, false), `Installed ${f.version} from the app file - the phone did not have the app`);
  const phoneVersion = on.name || String(on.code);
  if (on.code < 0 || f.versionCode <= on.code) return null;
  if (!f.installNewer) return `The run uses ${phoneVersion} on the phone (the app file has ${f.version})`;
  return outcome(await phone.install(file, true), `Installed ${f.version} over ${phoneVersion} - the app keeps its data and sign-in`, phoneVersion);
}

function outcome(said: string, done: string, phoneVersion?: string): string {
  if (/\bSuccess\b/.test(said)) return done;
  const why = /UPDATE_INCOMPATIBLE|VERSION_DOWNGRADE/.test(said)
    ? 'the app file cannot go over the app on the phone without removing the app and its data, and Trova never does that'
    : /INSUFFICIENT_STORAGE/.test(said) ? 'the phone has no room for it' : 'the phone refused it';
  return phoneVersion === undefined ? `Could not install the app file: ${why}`
    : `Could not install the app file: ${why}. The run uses ${phoneVersion} - to use the file, remove the app on the phone yourself`;
}

/** versionCode and versionName from `dumpsys package <pkg>`; null when the phone does not have it */
export function installedIn(dumpsys: string, pkg: string): { code: number; name: string } | null {
  if (!dumpsys.includes(`Package [${pkg}]`)) return null;
  const code = /versionCode=(\d+)/.exec(dumpsys)?.[1];
  return { code: code ? Number(code) : -1, name: /versionName=(\S+)/.exec(dumpsys)?.[1] ?? '' };
}
