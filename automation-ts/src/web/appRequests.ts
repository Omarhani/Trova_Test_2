import { Page, Request } from '@playwright/test';

/** a request open longer (a live feed) no longer counts */
const LIVE_MS = 10000;

/** the app's own requests since this was made: whether one is still on its way */
export class AppRequests {
  private readonly open = new Map<Request, number>();
  private readonly began = (r: Request): void => {
    if (['fetch', 'xhr'].includes(r.resourceType())) this.open.set(r, Date.now());
  };
  private readonly ended = (r: Request): void => {
    this.open.delete(r);
  };

  constructor(private readonly page: Page) {
    page.on('request', this.began);
    page.on('requestfinished', this.ended);
    page.on('requestfailed', this.ended);
  }

  busy(): boolean {
    return [...this.open.values()].some((at) => Date.now() - at < LIVE_MS);
  }

  stop(): void {
    this.page.off('request', this.began);
    this.page.off('requestfinished', this.ended);
    this.page.off('requestfailed', this.ended);
  }
}
