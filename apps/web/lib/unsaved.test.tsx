import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useUnsaved } from './hooks';

function Host({ on, onOpen }: { on: boolean; onOpen: () => void }) {
  useUnsaved(on, 'Leave?');
  return <a href="#next" onClick={onOpen}>Next</a>;
}

it('stops a link while work is unsaved and the person says no', () => {
  const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
  const opened = vi.fn();
  render(<Host on onOpen={opened} />);
  fireEvent.click(screen.getByText('Next'));
  expect(ask).toHaveBeenCalledWith('Leave?');
  expect(opened).not.toHaveBeenCalled();
  ask.mockReturnValue(true);
  fireEvent.click(screen.getByText('Next'));
  expect(opened).toHaveBeenCalledTimes(1);
});

it('asks nothing when all is saved', () => {
  const ask = vi.spyOn(window, 'confirm').mockClear();
  const opened = vi.fn();
  render(<Host on={false} onOpen={opened} />);
  fireEvent.click(screen.getByText('Next'));
  expect(ask).not.toHaveBeenCalled();
  expect(opened).toHaveBeenCalledTimes(1);
});

it('makes the browser ask before closing or reloading the tab', () => {
  render(<Host on onOpen={vi.fn()} />);
  expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(false); // false: it was prevented
});
