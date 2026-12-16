import { describe, expect, it } from 'vitest';
import { startingStatus } from './register';

const approved = { status: 'APPROVED' };

describe('startingStatus: what a child shows in the register before anyone touches them', () => {
  it('shows what is saved, whatever else is known', () => {
    expect(startingStatus({ status: 'LATE', live: { inRoom: false }, excuse: approved }, true)).toBe('LATE');
  });

  it('shows Present for a child the room’s reader hears, even with an excuse', () => {
    expect(startingStatus({ status: null, live: { inRoom: true }, excuse: approved }, true)).toBe('PRESENT');
  });

  it('shows Excused for a child with an accepted excuse', () => {
    expect(startingStatus({ status: null, live: { inRoom: false }, excuse: approved }, true)).toBe('EXCUSED');
    expect(startingStatus({ status: null, live: null, excuse: approved }, false)).toBe('EXCUSED');
  });

  it('shows Absent for a child the working reader doesn’t hear', () => {
    expect(startingStatus({ status: null, live: { inRoom: false }, excuse: null }, true)).toBe('ABSENT');
  });

  it('shows Present when no reader can say', () => {
    expect(startingStatus({ status: null, live: { inRoom: false }, excuse: null }, false)).toBe('PRESENT');
    expect(startingStatus({ status: null, live: null, excuse: null }, true)).toBe('PRESENT');
  });

  it('does not excuse a child whose excuse is still waiting', () => {
    expect(startingStatus({ status: null, live: null, excuse: { status: 'PENDING' } }, false)).toBe('PRESENT');
  });
});
