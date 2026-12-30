import * as fs from 'node:fs';
import * as path from 'node:path';
import { test } from '@playwright/test';
import type { BlockMeta } from './blockParams';
import { fresh } from './runStamp';

/** the values of the suite file that name the record made for a run of one case alone */
const GIVEN = 'trova.given';
const FILE = path.resolve(__dirname, '..', '..', 'target', 'trova-handed.json');

type Params = Record<string, string>;
type Handed = Record<string, string>;

function paramsNow(): Params {
  return (test.info().project.metadata as BlockMeta | undefined)?.params ?? {};
}

function read(file: string): Handed {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as Handed;
  } catch {
    return {}; // no case handed a record yet
  }
}

/**
 * Which value of the suite file a record is handed over as, by its name only, never the value. So a case that uses the
 * record can run alone later: the record is made first and its value is put there.
 */
export function rememberHanded(record: string, value: string, params: () => Params = paramsNow, file: string = FILE): void {
  try {
    const name = Object.entries(params()).find(([k, v]) => !k.startsWith('trova.') && v.trim() !== '' && fresh(v) === value)?.[0];
    const all = read(file);
    if (name === undefined || all[record] === name) return;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ ...all, [record]: name }), 'utf8');
  } catch {
    // only the case alone is not possible: the case that makes the record runs before it
  }
}

/** the record made for this run, read from the value it is handed over as; undefined in every other run */
export function givenRecord(record: string, params: () => Params = paramsNow, file: string = FILE): string | undefined {
  const now = params();
  const name = read(file)[record];
  return name !== undefined && (now[GIVEN] ?? '').split(',').includes(name) ? now[name] : undefined;
}
