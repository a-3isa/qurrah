import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { detailsText } from './auditText';
import { ar, en } from './strings';

describe('detailsText', () => {
  it('writes stored codes as the words the screens use', () => {
    expect(detailsText({ reason: 'SICK' }, en)).toBe('Reason: Illness');
    expect(detailsText({ system: 'NATIONAL_LANGUAGES' }, en)).toBe('System: National (Languages)');
    expect(detailsText({ status: 'WAITLISTED' }, en)).toBe('Status: Waiting list');
    expect(detailsText({ decision: 'GIVEN' }, en)).toBe('Decision: Agreed');
    expect(detailsText({ audience: 'CLASSES' }, en)).toBe('Audience: Classes');
    expect(detailsText({ kind: 'PRAISE' }, en)).toBe('Kind: Praise');
    expect(detailsText({ reason: 'SICK' }, ar)).toBe('Reason: مرض');
  });

  it('uses the role’s own name for a role, even where a reader kind has the same code', () => {
    expect(detailsText({ role: 'CANTEEN' }, en)).toBe(`Role: ${en.roles.CANTEEN}`);
    expect(detailsText({ kind: 'CANTEEN' }, en)).toBe('Kind: Canteen');
  });

  it('shows an unknown code as words, and anything else as it was written', () => {
    expect(detailsText({ x: 'SOME_CODE' }, en)).toBe('X: Some code');
    expect(detailsText({ name: 'KG' }, en)).toBe('Name: KG');
    expect(detailsText({ note: 'Spoke with the mother' }, en)).toBe('Note: Spoke with the mother');
  });

  it('keeps hiding ids, counting lists and answering yes or no', () => {
    expect(detailsText({ studentId: 'abc', classIds: ['a', 'b'], rooms: ['a', 'b'], on: true, off: false }, en)).toBe('Rooms: 2 · On: yes · Off: no');
  });
});

/** Every value of the enums the Activity log can show, read from the schema. */
const SCHEMA = readFileSync(join(__dirname, '..', '..', 'api', 'prisma', 'schema.prisma'), 'utf8');
const enumValues = (name: string): string[] => {
  const body = SCHEMA.match(new RegExp(`enum ${name} \\{([^}]*)\\}`))?.[1] ?? '';
  return body.split(/\r?\n/).map((line) => line.replace(/\/\/.*$/, '').trim()).filter(Boolean);
};

describe('the Activity log’s words for stored codes', () => {
  const enums = ['ExcuseReason', 'SchoolSystem', 'EnrolmentStatus', 'TripStatus', 'ConsentDecision', 'BehaviourKind', 'IncidentSeverity', 'AssessmentKind', 'ExceptionType', 'GatewayKind', 'Plan'];
  const codes = [...enums.flatMap((name) => {
    const values = enumValues(name);
    expect(values.length, `${name} gave no values`).toBeGreaterThanOrEqual(2);
    return values;
  }), 'SCHOOL', 'GRADES', 'CLASSES', 'ACTIVITY'];

  it.each([['English', en], ['Arabic', ar]] as const)('has every code in %s', (_, dict) => {
    const missing = codes.filter((c) => !dict.audit.values[c]);
    expect(missing).toEqual([]);
  });
});

describe('behaviour categories in the Activity log', () => {
  const categories = readFileSync(join(__dirname, '..', '..', 'api', 'src', 'behaviour', 'categories.ts'), 'utf8')
    .split(/\r?\n/)
    .filter((line) => /^\s+(PRAISE|CONCERN|INCIDENT): \[/.test(line))
    .flatMap((line) => [...line.matchAll(/'([A-Z]+)'/g)].map((m) => m[1]));

  it('reads the categories from the API', () => {
    expect(categories).toContain('DAMAGE');
    expect(categories.length).toBe(17);
  });

  it('writes each one as the word the behaviour screens use', () => {
    for (const code of categories) {
      expect(detailsText({ category: code }, en), code).toBe(`Category: ${en.beh.cat[code]}`);
      expect(detailsText({ category: code }, ar), code).toBe(`Category: ${ar.beh.cat[code]}`);
    }
    expect(detailsText({ category: 'DAMAGE' }, en)).toBe('Category: Damage to property');
    expect(detailsText({ category: 'KINDNESS' }, ar)).toBe('Category: حسن الخلق');
  });
});
