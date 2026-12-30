import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import { LangProvider } from '@/lib/i18n';
import { PaperPicker } from '@/components/StudentFiles';

let sending: Promise<void> | undefined;
vi.mock('@/lib/api', async (orig) => ({
  ...(await orig<any>()),
  upload: async (_path: string, f: File) => { await sending; return { id: `id-${f.name}`, kind: 'OTHER', mime: f.type }; },
}));

it('keeps every paper chosen at once', async () => {
  let kept: { name?: string }[] = [];
  function Host() {
    const [files, setFiles] = useState<any[]>([]);
    kept = files;
    return <PaperPicker files={files} onChange={setFiles} />;
  }
  render(<LangProvider><Host /></LangProvider>);
  const input = [...document.querySelectorAll<HTMLInputElement>('input[type=file]')].find((i) => i.multiple)!;
  const files = ['1.pdf', '2.pdf', '3.pdf'].map((n) => new File(['x'], n, { type: 'application/pdf' }));
  await act(async () => { fireEvent.change(input, { target: { files } }); });
  await waitFor(() => expect(kept.map((f) => f.name)).toEqual(['1.pdf', '2.pdf', '3.pdf']));
});

it('is busy from the moment a photo is chosen, and doesn’t bring back a paper removed meanwhile', async () => {
  let [shrunk, sent] = [() => {}, () => {}];
  sending = new Promise((ok) => { sent = ok; });
  // A large photo is made smaller first; here that takes as long as we like.
  vi.stubGlobal('createImageBitmap', () => new Promise((_, no) => { shrunk = () => no(new Error('no canvas')); }));
  const busy: boolean[] = [];
  let kept: { id: string }[] = [];
  function Host() {
    const [files, setFiles] = useState<any[]>([{ id: 'old', kind: 'OTHER', mime: 'application/pdf', name: 'old.pdf' }]);
    kept = files;
    return <PaperPicker files={files} onChange={setFiles} onBusy={(b) => busy.push(b)} />;
  }
  render(<LangProvider><Host /></LangProvider>);
  const input = [...document.querySelectorAll<HTMLInputElement>('input[type=file]')].find((i) => i.multiple)!;
  const photo = new File([new Uint8Array(1_600_000)], 'big.png', { type: 'image/png' });
  URL.createObjectURL = () => 'blob:x';
  await act(async () => { fireEvent.change(input, { target: { files: [photo] } }); });
  expect(input).toBeDisabled();
  expect(busy).toEqual([true]);

  await act(async () => shrunk());
  fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
  await act(async () => sent());
  await waitFor(() => expect(busy).toEqual([true, false]));
  expect(kept.map((f) => f.id)).toEqual(['id-big.png']);
});
