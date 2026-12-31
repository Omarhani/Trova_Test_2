// The id a suite wrote into the entry it kept. That it stands there proves nothing: a name a person types may look the same

const NUMBER = /^\d+$/, UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** the entry is the id, or holds it in one of the ways below */
export function holdsId(entry: string, id: string): boolean {
  return entry === id || endsWithId(entry, id) || besideId(entry, id);
}

/** "Employee|41", "Employee;41", "id=41" or a link that ends with the id: put together by the suite's code, no name a person types */
export function endsWithId(entry: string, id: string): boolean {
  if (id === '' || id === entry || !entry.endsWith(id)) return false;
  const before = entry.slice(0, -id.length);
  return /[|;=]$/.test(before) || /:\/\/.*\/$/.test(before);
}

/** "123 Annual leave", "(123)" or "Annual leave-123" of an older suite (not a day like 2026-12-24) */
export function besideId(entry: string, id: string): boolean {
  if (!NUMBER.test(id) && !UUID.test(id)) return false;
  return (entry.startsWith(id) && /^\s/.test(entry.slice(id.length))) || entry.includes(`(${id})`)
    || (entry.endsWith(`-${id}`) && !/\d-$/.test(entry.slice(0, -id.length)));
}

/** the name in an entry that has the id beside it: "Annual leave" of "123 Annual leave", '' of "(123)" */
export function nameBeside(entry: string, id: string): string {
  if (entry.includes(`(${id})`)) return entry.replace(`(${id})`, '').trim();
  return (entry.startsWith(id) ? entry.slice(id.length) : entry.slice(0, -id.length - 1)).trim();
}
