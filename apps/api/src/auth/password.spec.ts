import * as bcrypt from 'bcryptjs';
import { passwordMatches } from './password';

jest.mock('bcryptjs', () => {
  const actual = jest.requireActual('bcryptjs');
  return { ...actual, compare: jest.fn(actual.compare) };
});

describe('passwordMatches', () => {
  beforeEach(() => (bcrypt.compare as jest.Mock).mockClear());

  it('runs bcrypt even when there is no account', async () => {
    expect(await passwordMatches(null, 'x')).toBe(false);
    expect(await passwordMatches(undefined, 'x')).toBe(false);
    expect(bcrypt.compare).toHaveBeenCalledTimes(2);
  });

  it('matches the right password only', async () => {
    const hash = await bcrypt.hash('right-one', 4);
    expect(await passwordMatches(hash, 'right-one')).toBe(true);
    expect(await passwordMatches(hash, 'wrong')).toBe(false);
  });
});
