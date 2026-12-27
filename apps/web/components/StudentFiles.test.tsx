import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import { LangProvider } from '@/lib/i18n';
import { PaperPicker } from '@/components/StudentFiles';

vi.mock('@/lib/api', async (orig) => ({
  ...(await orig<any>()),
  upload: async (_path: string, f: File) => ({ id: `id-${f.name}`, kind: 'OTHER', mime: f.type }),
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
