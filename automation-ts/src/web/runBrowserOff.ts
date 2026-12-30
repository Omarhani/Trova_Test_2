import * as fs from 'node:fs';
import * as path from 'node:path';

/** <automation-ts>/target/run-browser-off-<run> (git-ignored), 'local' outside a platform run */
export function browserOffFile(env: NodeJS.ProcessEnv = process.env): string {
  const run = (env.TROVA_RUN_ID?.trim() || 'local').replace(/[^\w-]/g, '_');
  return path.resolve(__dirname, '..', '..', 'target', `run-browser-off-${run}`);
}

/**
 * once the run's one browser stopped answering (the app's page froze it), every later case waited
 * up to 25 s on it again, then opened a browser of its own while the frozen one kept the computer busy to the run's
 * end. The first case that finds it frozen notes it in the run's small file and stops it; later cases (each in a new
 * process) read the note and open their own browser at once. No value of the app is in it.
 */
export class RunBrowserOff {
  constructor(private readonly file: () => string = () => browserOffFile(),
              private readonly kill: (pid: number) => void = (pid) => process.kill(pid)) {}

  /** noted for the run; the frozen browser (its process number, when the run gave it) is stopped */
  mark(pid?: string): void {
    const file = this.file();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, 'off');
    const n = Number(pid);
    if (Number.isInteger(n) && n > 0) {
      try {
        this.kill(n);
      } catch {
        // already gone: nothing to stop
      }
    }
  }

  seen(): boolean {
    return fs.existsSync(this.file());
  }

  /** the run's browser answered once in this run - only then is a later silence a freeze */
  noteUp(): void {
    const file = `${this.file()}.up`;
    if (fs.existsSync(file)) return;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, 'up');
  }

  wasUp(): boolean {
    return fs.existsSync(`${this.file()}.up`);
  }

  forget(): void {
    fs.rmSync(this.file(), { force: true });
    fs.rmSync(`${this.file()}.up`, { force: true });
  }
}

export const runBrowserOff = new RunBrowserOff();
