import { asObject, asText, byName, section } from '../run/runDataFile';
import { testData, TestData } from '../run/testData';
import { Bounds, tapPoints } from '../core/checkTap';
import { ScreenNode, ScreenSnapshot } from './screenSnapshot';
import { bothWays, ListHands, lookThrough, SearchLimit, serverArea, whole } from './serverLower';

/**
 * The app's server choice on its start screen (boxes or radio buttons named Live / Stage / Test ...): before a saved login
 * value (the account code) is typed, the run ticks the server of its environment and checks it is ticked. The server =
 * the App server saved in Test data, else the environment's name. The screen offers servers and none fits = a plain
 * stop, never the app's default (often the real server).
 */

const SAYS_SERVER = /server|environment|(^|[^a-z])env([^a-z]|$)/i;

/** the server the run must pick: the App server in Test data, else the environment's name */
export function serverToPick(data: TestData = testData): string {
  return data.appServer() || data.env();
}

/** the plain stop when the app offers no server that fits: every server seen, and whether the list was seen to its end */
export const serverNotFound = (server: string, seen: string[], end = true): string =>
  `Trova did not find the server "${server}" in the app's server list (${end ? 'checked to the end of the list' : 'Trova stopped looking before the end of the list'}). The list has: ${seen.join(', ')}`;

/** the run's server is Production with 'Ask before runs on Production' on (the run's test data says it) and nobody said Yes at the run's start */
export const prodServerStop = "Stopped - the Production server was not approved, so nothing was done on it ('Ask before runs on Production' is on in Test data). Start the run in Trova and answer Yes, or turn the toggle off";

/** a box's name: its description, its text, else the end of its id */
export function serverName(n: ScreenNode): string {
  const m = /server[_-]?(?:checkbox|box|radio)?[_-]([^/:]+)$/i.exec(n.id);
  return (n.desc || n.text || (m ? m[1] : '')).trim();
}

/** the screen's tickable boxes with a name (the server's is found among them by its name) - at least two */
export function serverBoxes(s: ScreenSnapshot): ScreenNode[] {
  const list = s.nodes.filter((n) => (n.checkable || /server/i.test(n.id)) && serverName(n));
  return list.length >= 2 ? list : [];
}

/** the boxes whose id / description says server */
const offered = (s: ScreenSnapshot): ScreenNode[] => serverBoxes(s).filter((n) => SAYS_SERVER.test(`${n.id} ${n.desc}`));

/** the screen surely offers servers: two boxes or more that say so (a form's Male / Female never stops) */
export const offersServers = (s: ScreenSnapshot): boolean => offered(s).length >= 2;

/** the server's box: named exactly like it, else like one of its words ("Acme Test" -> Test); undefined = none for sure */
export function serverBox(s: ScreenSnapshot, server: string): ScreenNode | undefined {
  return named(serverBoxes(s), server) ?? likeWord(serverBoxes(s), server);
}

const only = (list: ScreenNode[]): ScreenNode | undefined => (list.length === 1 ? list[0] : undefined);
const named = (list: ScreenNode[], server: string): ScreenNode | undefined => only(list.filter((n) => serverName(n).toLowerCase() === server.trim().toLowerCase()));

function likeWord(list: ScreenNode[], server: string): ScreenNode | undefined {
  const words = server.trim().toLowerCase().split(/[\s_()/,]+/).filter(Boolean);
  return only(list.filter((n) => words.includes(serverName(n).toLowerCase())));
}

/** a value saved on a login of the run (Test data - Credentials): typing it starts a sign-in */
export function isSavedLoginValue(value: string, read: (name: string) => Record<string, unknown> = section): boolean {
  if (!value) return false;
  try {
    return Object.values(read('logins')).some((fields) => Object.values(asObject(fields as never)).some((v) => asText(v as never) === value));
  } catch {
    return false; // no run file: nothing saved
  }
}

/** what setting the server needs from the screen object: a tap that is said as a step, and a look until a match */
export interface ServerHands extends ListHands {
  tapAt(x: number, y: number, element: string): Promise<void>;
}

const TICK_SECONDS = 3;
const sameBox = (a: ScreenNode) => (b: ScreenNode) => b.id === a.id && serverName(b) === serverName(a);

/** taps the box (a whole-row box at its start, then its end, then its middle) and looks until it shows `want`;
 *  the screen it shows on, else a plain failure */
async function setBox(n: ScreenNode, want: boolean, hands: ServerHands): Promise<ScreenSnapshot> {
  for (const [x, y] of tapPoints(n.bounds)) {
    await hands.tapAt(x, y, `${want ? 'Tick' : 'Untick'} the ${serverName(n)} server`);
    const s = await hands.lookUntil((now) => now.nodes.some((b) => sameBox(n)(b) && b.checked === want), TICK_SECONDS);
    if (s) return s;
  }
  throw new Error(`Could not ${want ? 'tick' : 'untick'} the ${serverName(n)} server in the app`);
}

/** a server box other than the run's that is ticked */
const otherOn = (target: ScreenNode) => (n: ScreenNode): boolean => n.checked && /server/i.test(n.id) && !sameBox(target)(n);

/** only the run's server ticked on the screen that shows it */
async function tickOnly(target: ScreenNode, s: ScreenSnapshot, hands: ServerHands, data: TestData): Promise<ScreenSnapshot> {
  if (data.prodServer() && !data.prodServerYes()) throw new Error(`${prodServerStop} - nothing was typed`);
  let now = target.checked ? s : await setBox(target, true, hands);
  for (const other of serverBoxes(now).filter(otherOn(target))) now = await setBox(other, false, hands);
  return now;
}

/** the server this process picked lower in a list, and the box that was ticked before it */
let picked = { server: '', off: '' };

/** picked already and it stands lower: the box ticked before it is seen off, and no other is on */
const stillPicked = (s: ScreenSnapshot, server: string): boolean => !!picked.off && picked.server === server
  && offered(s).some((n) => serverName(n) === picked.off) && !offered(s).some((n) => n.checked);

/** the name an earlier run took after it saw the whole list and no server of exactly this name */
function keptName(server: string, app: string, read: (name: string) => Record<string, unknown> = section): string {
  try {
    const steps = asObject(asObject(byName(read('signIn') as never, `server list @ ${app}`)).recipe).steps;
    const mine = (Array.isArray(steps) ? steps : []).map((x) => asObject(x)).find((x) => asText(x.server).trim().toLowerCase() === server.trim().toLowerCase());
    return mine ? asText(mine.as) : '';
  } catch {
    return ''; // no run file: nothing kept
  }
}

/** the server is not on the screen - the whole list looked through, the server ticked, the list back at
 *  its top with no other server left ticked on the way (the app's default); nothing fits = the stop */
async function tickLower(s: ScreenSnapshot, area: Bounds, name: string, kept: string, hands: ServerHands, data: TestData): Promise<void> {
  const rows = offered(s), seen = new Map<string, ScreenNode>();
  const at = (server: string, or = '') => (now: ScreenSnapshot, last: boolean): ScreenNode | undefined => {
    offered(now).forEach((n) => { if (!seen.has(serverName(n))) seen.set(serverName(n), n); });
    return whole(named(serverBoxes(now), server) ?? named(serverBoxes(now), or), rows, last);
  };
  at(name)(s, false);
  let found = await bothWays(s, area, at(name, kept), hands, { limit: new SearchLimit(), element: `Look for the ${name} server in the list` });
  if (!found.node) {
    const end = found.end, like = end ? likeWord([...seen.values()], name) : undefined; // not seen to its end: the exact server may stand further down
    if (!like) throw new Error(serverNotFound(name, [...seen.keys()], end));
    const here = at(serverName(like))(found.screen, true);
    found = here ? { ...found, node: here } : await bothWays(found.screen, area, at(serverName(like)), hands, { limit: new SearchLimit(), element: `Back to the ${serverName(like)} server` });
    if (!found.node) throw new Error(serverNotFound(name, [...seen.keys()], end));
  }
  const target = found.node as ScreenNode, others = [...seen.values()].filter(otherOn(target));
  await onlyOneTicked(target, others, found, area, rows, hands, data);
  picked = { server: name, off: others.length ? serverName(others[0]) : '' };
}

const NOT_SEEN_OFF = 'Trova could not see that no other server is still ticked in the app';

/** the server ticked, then the list back to its top: any other server still ticked on the way is unticked; one that was
 *  ticked before (others) and was not passed on the way stands lower: gone down to, then back to the top */
async function onlyOneTicked(target: ScreenNode, others: ScreenNode[], found: { screen: ScreenSnapshot; moved: number }, area: Bounds, rows: ScreenNode[], hands: ServerHands, data: TestData): Promise<void> {
  let limit = new SearchLimit(), now = await tickOnly(target, found.screen, hands, data), full = found.moved - 1;
  let left = others.filter((n) => !/Radio/i.test(n.cls)); // ticked before the pick and not seen off yet (radio buttons: one at a time)
  const one = (x: ScreenSnapshot, last: boolean, it: (n: ScreenNode) => boolean): ScreenNode | undefined => {
    left = left.filter((o) => !serverBoxes(x).some((n) => sameBox(o)(n) && !n.checked));
    return whole(serverBoxes(x).find(it), rows, last);
  };
  one(now, true, () => false);
  for (let element: string | undefined = 'Back to the top of the server list'; ; element = undefined) {
    const up = await lookThrough(now, area, false, (x, last) => one(x, last, otherOn(target)), hands, { limit, element, full });
    if (!up.node && !up.end) throw new Error(NOT_SEEN_OFF);
    if (!up.node && !left.length) return;
    if (!up.node) limit = new SearchLimit();
    const down = up.node ? up : await lookThrough(up.screen, area, true, (x, last) => one(x, last, otherOn(target)) ?? (left.length ? undefined : target), hands, { limit });
    if (!down.node) throw new Error(NOT_SEEN_OFF);
    now = down.node === target ? down.screen : await setBox(down.node, false, hands);
    one(now, true, () => false);
    full = up.node ? 0 : down.moved - 1;
  }
}

/**
 * s: the screen the typing step already read (no extra read). A saved login value on a screen that offers servers: the
 * run's server ticked (only when it is not), any other server unticked, each checked on the screen; none fits = the stop.
 * true = the server list was moved: the caller reads its box's place again
 */
export async function serverFirst(s: ScreenSnapshot | undefined, value: string, hands: ServerHands, server = serverToPick, data: TestData = testData): Promise<boolean> {
  if (!s || !serverBoxes(s).length || !isSavedLoginValue(value)) return false;
  const name = server();
  if (offersServers(s) && !named(serverBoxes(s), name)) {
    if (stillPicked(s, name)) return false;
    const as = keptName(name, data.mobile().appPackage), kept = named(serverBoxes(s), as), area = kept ? undefined : serverArea(s, offered(s));
    if (kept) await tickOnly(kept, s, hands, data);
    if (kept) return false;
    if (area) {
      await tickLower(s, area, name, as, hands, data);
      return true;
    }
  }
  const target = serverBox(s, name);
  if (!target && offersServers(s)) throw new Error(serverNotFound(name, offered(s).map(serverName), !sideways(s)));
  if (target) await tickOnly(target, s, hands, data);
  return false;
}

/** the servers stand side by side in a part that scrolls: more of them may be out of sight */
const sideways = (s: ScreenSnapshot): boolean => s.nodes.some((n) => n.scrollable && offered(s).every((b) => n.bounds[0] <= b.bounds[0] && n.bounds[1] <= b.bounds[1] && n.bounds[2] >= b.bounds[2] && n.bounds[3] >= b.bounds[3]));
