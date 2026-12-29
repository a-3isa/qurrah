import { render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LangProvider, useI18n } from './i18n';

afterEach(() => vi.unstubAllGlobals());

function When({ iso }: { iso: string }) {
  return <p>{useI18n().dateTime(iso)}</p>;
}
const show = (lang: string, iso: string) => {
  vi.stubGlobal('localStorage', { getItem: () => lang });
  render(<LangProvider><When iso={iso} /></LangProvider>);
};

it('says a date and time in Arabic, with Latin digits and a 24-hour clock', async () => {
  show('ar', '2026-12-28T16:23:00Z');
  expect(await screen.findByText('28 ديسمبر، 18:23')).toBeTruthy();
});

it('says it in English, in Cairo time, and writes midnight as 00', async () => {
  show('en', '2026-12-28T22:05:00Z');
  expect(await screen.findByText('29 Dec, 00:05')).toBeTruthy();
});
