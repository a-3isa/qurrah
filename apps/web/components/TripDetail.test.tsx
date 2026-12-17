import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LangProvider } from '@/lib/i18n';
import { en } from '@/lib/strings';
import { TripDetail } from './TripDetail';

const paths: string[] = [];
let me: { id: string; role: string };
vi.mock('@/lib/session', () => ({ useSession: () => ({ me }) }));
vi.mock('@/lib/hooks', () => ({
  useApi: (path: string | null) => {
    if (path) paths.push(path);
    return { data: { rows: [] }, loading: false, error: null, reload: vi.fn() };
  },
  useAction: () => ({ busy: false, error: null, run: vi.fn() }),
  useEvery: vi.fn(),
}));

const trip = {
  id: 't1',
  title: 'Pyramids',
  status: 'CLOSED',
  date: '2030-03-05',
  departTime: '08:00',
  returnTime: '14:00',
  destination: 'Giza',
  classes: [],
  leader: null,
  fee: null,
  counts: { students: 9, given: 1, declined: 0, waiting: 6 },
};

const show = () =>
  render(
    <LangProvider>
      <TripDetail trip={trip} onBack={vi.fn()} onEdit={vi.fn()} onChanged={vi.fn()} />
    </LangProvider>,
  );

describe('TripDetail', () => {
  beforeEach(() => {
    paths.length = 0;
  });

  it('shows a social worker the trip and its counts, and does not ask for the parents’ answers', () => {
    me = { id: 'u1', role: 'SOCIAL_WORKER' };
    show();
    expect(screen.getByText('Pyramids')).toBeTruthy();
    expect(screen.getByText(en.act.consentsLine(1, 0, 6))).toBeTruthy();
    expect(paths.filter((p) => p.endsWith('/consents'))).toEqual([]);
  });

  it('loads the answers for Student Affairs', () => {
    me = { id: 'u2', role: 'SCHOOL_ADMIN' };
    show();
    expect(paths).toContain('/trips/t1/consents');
  });
});
