import { boxName, tapPoints } from '../../core/checkTap';
import { ScreenSnapshot } from '../screenSnapshot';
import { BaseScreen } from './base/BaseScreen';

/** a server box on the account screen: its name ("Stage") and whether it is ticked */
export interface ServerBox {
  name: string;
  ticked: boolean;
}

const SERVER_BOX_PREFIX = 'server_checkbox_';
/** the screen's welcome words in English or Arabic */
const WELCOME = ['Welcome to', 'مرحبا بك في'];

/** The app's account screen ("Welcome to AVAILO"): the account code box and the server list */
export class AccountScreen extends BaseScreen {
  private readonly accountCodeField = "//android.widget.EditText[@resource-id='account_code_text_field']";
  private readonly serverBoxes = `//android.widget.CheckBox[contains(@resource-id,'${SERVER_BOX_PREFIX}')]`;

  /** the account screen shows: its welcome words (English or Arabic) and the account code box */
  async isShown(seconds = 30): Promise<boolean> {
    const welcome = (s: ScreenSnapshot) => s.nodes.some((n) => WELCOME.some((w) => n.text.includes(w) || n.desc.includes(w)));
    return (await this.lookUntil(welcome, seconds)) !== undefined && this.isPresent(this.accountCodeField, 10);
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
