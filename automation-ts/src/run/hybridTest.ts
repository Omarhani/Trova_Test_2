import { mergeTests } from '@playwright/test';
import { phoneTest } from '../phone/phoneTest';
import { webTest } from '../web/webTest';

/**
 * The hybrid test base - one test on the browser AND the phone app (hybrid = browser + phone app). It
 * gets the run's one browser tab (page) and the run's one phone session (phone), each with its own rules as in webTest
 * and phoneTest; the run starts the phone tools for it (phoneBlocks) as it does for a phone block.
 */
export const hybridTest = mergeTests(webTest, phoneTest);
