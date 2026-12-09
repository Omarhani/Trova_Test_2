import { phoneTest as test, param, checkEquals, checkTrue } from '../../base/BaseTest';
import { AccountScreen, WELCOME } from '../../../src/phone/screens/AccountScreen';

/** the server names in a block parameter ("Live,Stage") */
function names(value: string): string[] {
  return value.split(',').map((n) => n.trim()).filter(Boolean);
}

const serverList = (): string[] => names(param('servers', 'Live,Stage,Test,Live-Dr'));
const pickedServer = (): string => param('server_to_pick', 'Stage');
const firstOpenServer = (): string => param('first_open_server', 'Live');

// Each test is its own block of the suite: the app the block starts with is the point of the test.
// The app's language is kept with its data; a clean app opens in English.
test('testPickAServerAndSwitchTheAppToArabic', async ({ phone }) => {
  const account = new AccountScreen(phone);
  // Step 1: a clean app opens on the account screen in English
  checkTrue('The account screen shows', await account.isShown());
  checkEquals('The welcome words on a clean app', await account.welcome(), WELCOME.english);
  // Step 2: the server list and the server ticked on a first open
  checkEquals('The servers in the list', (await account.servers()).map((s) => s.name), serverList());
  checkEquals('The ticked server on a first open', await account.tickedServers(), [firstOpenServer()]);
  // Step 3: pick a server
  await account.pickServer(pickedServer());
  checkEquals('The ticked server after the pick', await account.tickedServers(), [pickedServer()]);
  // Step 4: switch the app to Arabic
  checkEquals('The welcome words after switching to Arabic', await account.switchToArabic(), WELCOME.arabic);
});

test('testTheSameUserReopensTheAppWithItsDataKept', async ({ phone }) => {
  const account = new AccountScreen(phone);
  // Step 1: the app, opened again with its data kept, shows the account screen
  checkTrue('The account screen shows', await account.isShown());
  // Step 2: the language chosen in the block before is kept
  checkEquals('The welcome words of the kept app', await account.welcome(), WELCOME.arabic);
});

test('testAppStartsCleanWhenItsDataIsNotKept', async ({ phone }) => {
  const account = new AccountScreen(phone);
  // Step 1: the app opens on the account screen
  checkTrue('The account screen shows', await account.isShown());
  // Step 2: a clean app is back in English
  checkEquals('The welcome words on a clean app', await account.welcome(), WELCOME.english);
});
