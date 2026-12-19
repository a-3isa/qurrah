// No imports here: the dashboard's Arabic test reads this file as it is.

export interface LessonRef { cls: string; subject: string; period: number }
const lessonOf = (l: LessonRef) => `${l.subject} with ${l.cls}`;

/** Sentences the server writes for staff. Each has an Arabic pattern in apps/web/lib/i18n.tsx (SERVER_AR). */
export const staffText = {
  noReader: (room: string, l: LessonRef) => `${room} has no smart band reader. Please mark ${lessonOf(l)} (period ${l.period}) by hand.`,
  readerOffline: (room: string, l: LessonRef) => `The smart band reader in ${room} was offline. Please mark ${lessonOf(l)} (period ${l.period}) by hand.`,
  readerSilent: (name: string, room?: string | null) => `Smart band reader “${name}”${room ? ` in ${room}` : ''} isn’t reporting. Please mark lessons there by hand.`,
  lowBattery: (name: string, percent: number) => `${name}’s smart band battery is at ${percent}%. Please replace it soon.`,
  notJoined: (name: string, at: string, l: LessonRef, room: string) => `${name} came in at ${at} but hasn’t been in ${lessonOf(l)} in ${room} (period ${l.period}).`,
  missedLesson: (name: string, at: string, l: LessonRef) => `${name} arrived at ${at} but wasn’t in ${lessonOf(l)} (period ${l.period}).`,
  partOfLesson: (name: string, l: LessonRef, percent: number) => `${name} was in ${lessonOf(l)} (period ${l.period}) for only ${percent}% of the lesson.`,
  wentOut: (name: string, at: string) => `${name} went out through the gate at ${at} before the end of the school day.`,
  registerNotTaken: (l: LessonRef, teacher: string | null) => `The register for ${lessonOf(l)} (period ${l.period}) hasn’t been taken yet.${teacher ? ` Teacher: ${teacher}.` : ''}`,
  urgentTitle: (name: string, why: 'UNKNOWN' | 'NO_ANSWER') => `URGENT: ${name} isn’t at school and the parents ${why === 'UNKNOWN' ? 'don’t know where' : 'haven’t answered'}`,
};
