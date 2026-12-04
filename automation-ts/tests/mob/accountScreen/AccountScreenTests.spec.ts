import { phoneTest as test, param, checkEquals, checkTrue } from '../../base/BaseTest';
import { AccountScreen } from '../../../src/phone/screens/AccountScreen';

/** the server names in a block parameter ("Live,Stage") */
function names(value: string): string[] {
  return value.split(',').map((n) => n.trim()).filter(Boolean);
}

const serverList = (): string[] => names(param('servers', 'Live,Stage,Test,Live-Dr'));
const pickedServer = (): string => param('server_to_pick', 'Stage');
const firstOpenServer = (): string => param('first_open_server', 'Live');

// Each test is its own block of the suite: the app the block starts with is the point of the test
test('testPickTheStageServerOnTheAccountScreen', async ({ phone }) => {
  const account = new AccountScreen(phone);
  // Step 1: the app opens on the account screen
  checkTrue('The account screen shows', await account.isShown());
  // Step 2: the server list and the server ticked on a first open
  checkEquals('The servers in the list', (await account.servers()).map((s) => s.name), serverList());
  checkEquals('The ticked server on a first open', await account.tickedServers(), [firstOpenServer()]);
  // Step 3: pick the server
  await account.pickServer(pickedServer());
  checkEquals('The ticked server after the pick', await account.tickedServers(), [pickedServer()]);
});

test('testTheSameUserReopensTheAppWithItsDataKept', async ({ phone }) => {
  const account = new AccountScreen(phone);
  // Step 1: the app, opened again with its data kept, shows the account screen
  checkTrue('The account screen shows', await account.isShown());
  // Step 2: a reopened app starts on its own first server - the pick is not kept
  checkEquals('The ticked server after the app is opened again', await account.tickedServers(), [firstOpenServer()]);
});

test('testAppStartsCleanWhenItsDataIsNotKept', async ({ phone }) => {
  const account = new AccountScreen(phone);
  // Step 1: the app opens on the account screen
  checkTrue('The account screen shows', await account.isShown());
  // Step 2: the server ticked on a first open, not the one picked before
  checkEquals('The ticked server on a clean app', await account.tickedServers(), [firstOpenServer()]);
});
