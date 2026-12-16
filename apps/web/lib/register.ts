import type { Status } from '@/components/ui';

/** What a child shows in the register before anyone touches them. `live`: the room's reader is working and the lesson is on. */
export function startingStatus(s: { status: Status | null; live: { inRoom: boolean } | null; excuse: { status: string } | null }, live: boolean): Status {
  if (s.status) return s.status;
  if (live && s.live?.inRoom) return 'PRESENT';
  if (s.excuse?.status === 'APPROVED') return 'EXCUSED';
  return live && s.live ? 'ABSENT' : 'PRESENT';
}
