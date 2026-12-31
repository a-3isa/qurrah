import { describe, expect, it } from 'vitest';
import { parentBody } from '@/components/ParentFields';
import { fullMobile } from './enrol';

describe('a mobile, however it is typed', () => {
  // The same list is tested in the API (common/validation.spec.ts) and the parent app (widget_test.dart).
  it.each(['0100 123 4567', '100 123 4567', '+20 100 123 4567', '0020 100-123-4567', '201001234567', '+20 0100 123 4567', '٠١٠٠ ١٢٣ ٤٥٦٧', '٠٠٢٠١٠٠١٢٣٤٥٦٧'])('reads %s as +201001234567', (typed) => {
    expect(fullMobile(typed)).toBe('+201001234567');
  });

  it('uses the country chosen, unless the number brings its own', () => {
    expect(fullMobile('050 123 4567', '+966')).toBe('+966501234567');
    expect(fullMobile('+20 100 123 4567', '+966')).toBe('+201001234567');
    expect(fullMobile('00966 50 123 4567')).toBe('+966501234567');
  });

  it('leaves the mobile out of a parent when none was typed', () => {
    const form = { relation: 'MOTHER', name: 'Dina', email: 'dina@example.com', code: '+20', phone: ' ' };
    expect(parentBody(form)).not.toHaveProperty('phone');
    expect(parentBody({ ...form, phone: '01001234567' })).toHaveProperty('phone', '+201001234567');
  });
});
