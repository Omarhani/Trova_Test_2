import { boxName, tapPoints } from '../../core/checkTap';
import { ScreenSnapshot } from '../screenSnapshot';
import { BaseScreen } from './base/BaseScreen';

/** a server box on the account screen: its name ("Stage") and whether it is ticked */
export interface ServerBox {
  name: string;
  ticked: boolean;
}

const SERVER_BOX_PREFIX = 'server_checkbox_';
/** the screen's welcome words in each app language */
export const WELCOME = { english: 'Welcome to', arabic: 'مرحبا بك في' } as const;

/** The app's account screen ("Welcome to AVAILO"): the account code box and the server list */
export class AccountScreen extends BaseScreen {
  private readonly accountCodeField = "//android.widget.EditText[@resource-id='account_code_text_field']";
  private readonly serverBoxes = `//android.widget.CheckBox[contains(@resource-id,'${SERVER_BOX_PREFIX}')]`;
  /** the language button names the other language: "العربية" on the English screen */
  private readonly arabicButton = "//*[@content-desc='العربية']";

  /** the account screen shows: its welcome words (English or Arabic) and the account code box */
  async isShown(seconds = 30): Promise<boolean> {
    return (await this.lookUntil((s) => welcomeOf(s) !== '', seconds)) !== undefined && this.isPresent(this.accountCodeField, 10);
  }

  /** the welcome words the screen shows now (English or Arabic), waiting up to seconds for one; '' when neither shows */
  async welcome(seconds = 10): Promise<string> {
    const s = await this.lookUntil((x) => welcomeOf(x) !== '', seconds);
    return s ? welcomeOf(s) : '';
  }

  /** switches the app to Arabic and waits for the Arabic welcome */
  async switchToArabic(): Promise<string> {
    await this.tap(this.arabicButton, 10, 'Language العربية');
    const s = await this.lookUntil((x) => welcomeOf(x) === WELCOME.arabic, 10);
    return s ? welcomeOf(s) : await this.welcome(1);
  }

  /** the server list top to bottom, each with its tick */
  async servers(): Promise<ServerBox[]> {
    await this.isPresent(this.serverBoxes, 10);
    return (await this.look()).boxes(SERVER_BOX_PREFIX).map((b) => ({ name: boxName(b), ticked: b.checked }));
  }

  /** the names of the ticked servers */
  async tickedServers(): Promise<string[]> {
    return (await this.servers()).filter((s) => s.ticked).map((s) => s.name);
  }

  /** ticks one server's box where its tick is (a row ticks only at its tick) and waits until it shows ticked */
  async pickServer(name: string): Promise<void> {
    const id = SERVER_BOX_PREFIX + name;
    const box = (s: ScreenSnapshot) => s.boxes(SERVER_BOX_PREFIX).find((b) => b.id === id);
    const shown = await this.lookUntil((s) => box(s) !== undefined, 10);
    const start = shown && box(shown);
    if (!start) throw new Error(`The server "${name}" is not in the list`);
    if (start.checked) return;
    for (const [x, y] of tapPoints(start.bounds)) {
      await this.tapAt(x, y, `Server ${name}`);
      if (await this.lookUntil((s) => box(s)?.checked === true, 2)) return;
    }
    throw new Error(`The server "${name}" did not show ticked after it was tapped`);
  }
}

/** which welcome words a screen shows: English, Arabic or none ('') */
function welcomeOf(s: ScreenSnapshot): string {
  const has = (w: string) => s.nodes.some((n) => n.text.includes(w) || n.desc.includes(w));
  return has(WELCOME.arabic) ? WELCOME.arabic : has(WELCOME.english) ? WELCOME.english : '';
}
