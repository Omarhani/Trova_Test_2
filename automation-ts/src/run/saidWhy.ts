import * as fs from 'node:fs';

const SAID = /^\s*\/\/[ \t]*(Changes nothing|No before):[ \t]*(\S.{8,}?)\s*$/im;

/**
 * A test that reads no record before and after its action says why in one line of its own ("// Changes nothing: ...",
 * "// No before: ..."): the tester sees that line with its checks. file, line = where the test starts.
 */
export function saidWhy(file: string, line: number): string | undefined {
  const own = (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '').split(/\r?\n/).slice(line - 1);
  const end = own.findIndex((l) => /^\}\);?/.test(l));
  const said = SAID.exec(own.slice(0, end < 0 ? own.length : end).join('\n'));
  if (!said) return undefined;
  return `${/^c/i.test(said[1]) ? 'Changes nothing' : 'Nothing to read before'}: ${said[2]}`;
}
