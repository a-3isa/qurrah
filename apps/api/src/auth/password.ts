import { randomBytes } from 'crypto';
import * as bcrypt from 'bcryptjs';

// A hash nobody's password matches, so an unknown email costs the same time as a wrong password.
const DUMMY_HASH = bcrypt.hashSync(randomBytes(16).toString('hex'), 10);

/** Always runs one bcrypt comparison, so the reply time doesn't tell whether the account exists. */
export async function passwordMatches(hash: string | null | undefined, plain: string): Promise<boolean> {
  const ok = await bcrypt.compare(plain, hash ?? DUMMY_HASH);
  return !!hash && ok;
}
