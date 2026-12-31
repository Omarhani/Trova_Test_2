/**
 * "[E2] Name in the list": the check proves line 2 of the case's Expected. The number goes with the check's event, so the
 * run knows the lines that have no check; the mark itself is never shown. A test of two cases names the case too: "[TC-15 E1] Saved".
 */
const MARK = /\[(?:(TC-\d+) )?(E\d+(?:, ?E\d+)*)\] ?/g;

export const unmarked = (text: string): string => text.replace(MARK, '');

/** the numbers of the lines a check proves: { x: [2] }, those of one case also as { xc: ['TC-15 E2'] }, or nothing */
export function expectedLines(what: string): { x?: number[]; xc?: string[] } {
  const all = [...what.matchAll(MARK)].flatMap((m) => [...m[2].matchAll(/\d+/g)].map((n) => ({ line: Number(n[0]), of: m[1] })));
  const xc = all.filter((l) => l.of).map((l) => `${l.of} E${l.line}`);
  return { ...(all.length ? { x: all.map((l) => l.line) } : {}), ...(xc.length ? { xc } : {}) };
}
