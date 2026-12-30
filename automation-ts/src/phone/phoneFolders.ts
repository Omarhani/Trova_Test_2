/**
 * Where a project keeps its phone automation: screens in src/phone/screen, tests under tests/mob, apart from the web
 * folders. Projects made before keep src/phone/screens and tests/mobile - both names are read everywhere, so no phone
 * test is ever missed. The one place in this project that knows the two name pairs.
 */
export const PHONE_TEST_FOLDERS = ['tests/mob/', 'tests/mobile/'] as const;

/** true for a spec under tests/mob/ or tests/mobile/ ("./tests\mob\a.spec.ts" too) */
export function isPhoneSpec(spec: string): boolean {
  const s = spec.replace(/\\/g, '/').replace(/^\.?\//, '').toLowerCase();
  return PHONE_TEST_FOLDERS.some((folder) => s.startsWith(folder));
}
