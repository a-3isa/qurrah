import { fullMobile, MOBILE_RE } from './validation';

// The same list is tested in the dashboard (lib/enrol.test.ts) and the parent app (widget_test.dart).
const SAME = ['0100 123 4567', '100 123 4567', '+20 100 123 4567', '0020 100-123-4567', '201001234567', '+20 0100 123 4567', '٠١٠٠ ١٢٣ ٤٥٦٧', '٠٠٢٠١٠٠١٢٣٤٥٦٧'];

describe('mobiles', () => {
  it.each(SAME)('reads %s as +201001234567', (typed) => {
    expect(fullMobile(typed)).toBe('+201001234567');
    expect(fullMobile(typed)).toMatch(MOBILE_RE);
  });

  it('keeps another country’s number', () => {
    expect(fullMobile('+966 50 123 4567')).toBe('+966501234567');
    expect('+966501234567').toMatch(MOBILE_RE);
  });

  it.each(['+20100123456', '+2010012345678', '+20201001234567', '+20223456789', '0100 123', '', '+'])('refuses %s', (typed) => {
    expect(typed.startsWith('+') ? typed : fullMobile(typed)).not.toMatch(MOBILE_RE);
  });
});
