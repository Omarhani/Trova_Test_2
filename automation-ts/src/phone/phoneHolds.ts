/** who the phone app is signed in as in this test - '' = nobody known, so the app's sign-in runs */
let login = '';

export const phoneHolds = {
  get: (): string => login,
  set: (now: string): void => { login = now; },
};
