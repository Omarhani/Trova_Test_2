import { webTest as test, param, checkEquals } from '../../base/BaseTest';
import { SideMenu } from '../../../src/web/pages/SideMenu';
import { checkChange } from '../../../src/records/checkChange';
import { MissingData } from '../../../src/report/failureKind';

test('testTurnTheSettingOnOpenTheMobileAppAsAnEmployeeThenTurnItOffAndOpenTheAppAgain', async ({ page }) => {
  // the employee's account, by the name the Accounts list shows
  const account = param('overtime_account', 'Auto_OverTime');
  const savedMessage = param('settings_saved_message', 'تم حفظ معلومات الحساب بنجاح');
  const accounts = await new SideMenu(page).openAccounts();
  const reopen = () => accounts.openGeneralSettingsOf(account);
  await reopen();
  // the setting as it was, put back at the end - also after a failure
  const wasOn = await accounts.overtimeRequestIsOn(true);
  let toast = '';
  try {
    // start from off, so turning it on is a change the app must save
    if (wasOn) await accounts.saveOvertimeRequest(false);
    await checkChange([{ what: 'Enable Employee Overtime Request after turning it on', read: (want) => accounts.overtimeRequestIsOn(want), before: false, after: true }],
      async () => { toast = await accounts.saveOvertimeRequest(true); }, reopen);
    checkEquals('Message after saving the setting on', toast, savedMessage);
    await checkChange([{ what: 'Enable Employee Overtime Request after turning it off', read: (want) => accounts.overtimeRequestIsOn(want), before: true, after: false }],
      async () => { toast = await accounts.saveOvertimeRequest(false); }, reopen);
    checkEquals('Message after saving the setting off', toast, savedMessage);
  } finally {
    // the setting back as it was before the test (the account's settings stay open after the last check)
    if (!(await accounts.generalSettingsShown())) await reopen();
    const nowOn = await accounts.overtimeRequestIsOn(wasOn);
    if (nowOn !== wasOn) {
      await checkChange([{ what: 'Enable Employee Overtime Request set back as it was', read: (want) => accounts.overtimeRequestIsOn(want), before: nowOn, after: wasOn }],
        () => accounts.saveOvertimeRequest(wasOn), reopen);
    }
  }
  // [E1] is shown only in the employee's mobile app, which this website suite does not open - reported after the setting is back
  throw new MissingData('Expected: [E1] the Overtime Request screen is there when the setting is on and gone when it is off · Actual: could not be checked - the employee\'s mobile app is not part of this website suite');
});
