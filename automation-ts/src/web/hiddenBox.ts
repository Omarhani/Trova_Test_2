import { Locator } from '@playwright/test';
import { hiddenValues } from '../run/hiddenValues';

/** a value the platform keeps hidden shows as dots in its box, from before it is typed: no picture, video or live view holds it */
export async function dotsForHidden(found: Locator, value: string, ms: number): Promise<void> {
  if (!hiddenValues.has(value)) return;
  await found.evaluate((e) => (e as HTMLElement).style.setProperty('-webkit-text-security', 'disc', 'important'), undefined, { timeout: ms });
}
