import { plain } from '../core/plainWords';
import { ScreenNode, ScreenSnapshot } from './screenSnapshot';

/** what the upload and the notification steps need from the phone - given by PhoneActions, a fake in a try */
export interface MoreDeps {
  shell: (...args: string[]) => Promise<string>;
  /** puts the bytes in a file on the phone */
  push: (to: string, bytes: Buffer) => Promise<unknown>;
  look: () => Promise<ScreenSnapshot>;
  lookUntil: (match: (s: ScreenSnapshot) => boolean, seconds: number) => Promise<ScreenSnapshot | undefined>;
}

const DOWNLOADS = ['downloads', 'download', 'التنزيلات', 'التنزيل'];
const CONFIRM = ['ok', 'done', 'set', 'confirm', 'apply', 'select', 'open', 'موافق', 'تم', 'حسنا', 'حسناً', 'تأكيد', 'اختيار', 'فتح'];
const SAFE_NAME = /^[^/\\'"`$]+$/;
/** about 3 s for the app to take the file */
const TAKE_SECONDS = 3;
/** about 10 s for the notification */
const NOTIFICATION_SECONDS = 10;
const SHADE = 'com.android.systemui';
const HEADER = /(clock|date|header|carrier|qs_|quick_settings|battery|status_bar)/i;

const words = (n: ScreenNode): string => plain(n.text || n.desc);
const middle = (n: ScreenNode): [number, number] => [Math.round((n.bounds[0] + n.bounds[2]) / 2), Math.round((n.bounds[1] + n.bounds[3]) / 2)];
const tapNode = (d: MoreDeps, n: ScreenNode): Promise<string> => d.shell('input', 'tap', ...middle(n).map(String));
const byWords = (s: ScreenSnapshot, list: string[]): ScreenNode | undefined => s.nodes.find((n) => list.includes(words(n)));
const fileIn = (s: ScreenSnapshot, name: string): ScreenNode | undefined => s.nodes.find((n) => words(n) === plain(name));
const stillThere = (s: ScreenSnapshot, f: ScreenNode): boolean => s.nodes.some((n) => words(n) === words(f) && n.bounds.join() === f.bounds.join());

/** the form shows the file's name - whole, or cut by the app ("invoice_mar…pdf": its start and its end) */
export function namesFile(n: ScreenNode, name: string): boolean {
  const w = words(n), f = plain(name);
  if (w === f) return true;
  const cut = w.split(/…|\.\.\./);
  return cut.length === 2 && cut[0].trim().length >= 3 && f.startsWith(cut[0].trim()) && f.endsWith(cut[1].trim())
    && cut[0].trim().length + cut[1].trim().length < f.length;
}

/** the picker's file: shown at once, else after its Downloads place is opened; none = Failed in plain words */
async function pickFile(d: MoreDeps, name: string, seconds: number): Promise<ScreenNode> {
  const s = await d.lookUntil((x) => !!fileIn(x, name) || !!byWords(x, DOWNLOADS), seconds);
  const place = s && !fileIn(s, name) ? byWords(s, DOWNLOADS) : undefined;
  if (place) await tapNode(d, place);
  const after = place ? await d.lookUntil((x) => !!fileIn(x, name), seconds) : s;
  const pick = after && fileIn(after, name);
  if (!pick) throw new Error(`Expected: the file "${name}" in the phone's file picker / Actual: the picker does not show it`);
  return pick;
}

/**
 * the attachment is put in the phone's Download folder, the button opens the file picker, the file is
 * chosen (confirmed when the picker asks) and the form must show its name - new since the tap - else Failed; a name already
 * on the form before the tap = Could not check (nobody can tell the app took it).
 */
export async function uploadFile(d: MoreDeps, button: [number, number], file: { name: string; bytes: Buffer }, seconds: number): Promise<void> {
  const name = file.name.trim();
  if (!name || !SAFE_NAME.test(name) || name === '.' || name === '..') throw new Error('upload needs a file name of Test Data > Attachments');
  const to = `/sdcard/Download/${name}`;
  await d.push(to, file.bytes);
  await d.shell('am', 'broadcast', '-a', 'android.intent.action.MEDIA_SCANNER_SCAN_FILE', '-d', `'file://${to}'`); // the picker lists it at once
  const had = (await d.look()).nodes.some((n) => namesFile(n, name));
  await d.shell('input', 'tap', String(button[0]), String(button[1]));
  const pick = await pickFile(d, name, seconds);
  await tapNode(d, pick);
  let now = await d.look();
  const ok = stillThere(now, pick) ? byWords(now, CONFIRM) : undefined;
  if (ok) { await tapNode(d, ok); now = await d.look(); }
  if (stillThere(now, pick)) throw new Error(`Expected: the file "${name}" chosen / Actual: the file picker is still open`);
  if (had) throw new Error(`Could not check - the form already showed "${name}" before the upload`);
  if (!(await d.lookUntil((x) => x.nodes.some((n) => namesFile(n, name)), TAKE_SECONDS))) {
    throw new Error(`Expected: the form shows the file "${name}" / Actual: the file picker closed but the form does not show it`);
  }
}

/** the notification row with the words: on the phone's list, never its header */
const rowOf = (s: ScreenSnapshot, wanted: string): ScreenNode | undefined => s.nodes.find((n) => n.pkg === SHADE && !HEADER.test(n.id)
  && plain(`${n.text} ${n.desc}`).includes(wanted));
/** a folded group of notifications ("Expand") hides rows - the list was not fully read */
const folded = (s: ScreenSnapshot): boolean => s.nodes.some((n) => n.pkg === SHADE
  && ((/expand_button/.test(n.id) && !/collapse|طي/i.test(n.desc)) || /^(expand|توسيع)$/i.test(n.desc.trim())));

/**
 * the phone's notification list is opened and the notification with the words tapped (read again for about
 * 10 s). Not there = Failed, the list closed; the list never read = "Could not check".
 */
export async function openNotification(d: MoreDeps, text: string, seconds = NOTIFICATION_SECONDS): Promise<void> {
  const wanted = plain(text);
  if (!wanted) throw new Error('open notification needs the words of the notification');
  await d.shell('cmd', 'statusbar', 'expand-notifications');
  let read = false, last: ScreenSnapshot | undefined;
  const s = await d.lookUntil((x) => { last = x; read = read || x.nodes.some((n) => n.pkg === SHADE); return !!rowOf(x, wanted); }, seconds);
  const row = s && rowOf(s, wanted);
  if (row) { await tapNode(d, row); return; }
  await d.shell('cmd', 'statusbar', 'collapse');
  if (!read) throw new Error('Could not check - Trova could not read the notification list');
  if (last && folded(last)) throw new Error('Could not check - a folded group on the notification list hides some notifications');
  throw new Error(`Expected: the notification "${text}" / Actual: the notification list does not show it`);
}
