import { describe, expect, it } from 'vitest';
import { staffText } from '../../api/src/common/staff-text';
import { isolateLatin, serverTextAr } from './i18n';
import { fillings, serverMessages } from './serverMessages';

const LRI = '⁦';
const PDI = '⁩';

describe('isolateLatin', () => {
  it('keeps a class code from running backwards inside Arabic text', () => {
    expect(isolateLatin('الفصل 4-A')).toBe(`الفصل ${LRI}4-A${PDI}`);
  });

  it('keeps a time range in one piece', () => {
    expect(isolateLatin('من 09:50–10:35 يوميًا')).toBe(`من ${LRI}09:50–10:35${PDI} يوميًا`);
  });

  it('keeps an email or a phone number in one piece', () => {
    expect(isolateLatin('البريد dina@example.com')).toBe(`البريد ${LRI}dina@example.com${PDI}`);
    expect(isolateLatin('الهاتف +201005550192')).toBe(`الهاتف ${LRI}+201005550192${PDI}`);
  });

  it('puts text with no Arabic in it in a single island, and leaves text with no Latin alone', () => {
    expect(isolateLatin('4-A · Math · Room 204')).toBe(`${LRI}4-A · Math · Room 204${PDI}`);
    expect(isolateLatin('الحضور')).toBe('الحضور');
    expect(isolateLatin('')).toBe('');
  });
});

describe('serverTextAr', () => {
  it('says a sentence from the server again in Arabic', () => {
    expect(serverTextAr('Salma came in at 07:42 but hasn’t been in Math with 4-A in Room 204 (period 2).')).toBe('Salma: وصول إلى المدرسة الساعة 07:42، دون حضور حصة Math لفصل 4-A في Room 204 (الحصة 2).');
  });

  it('shows anything it does not know as it came', () => {
    expect(serverTextAr('A sentence nobody translated.')).toBe('A sentence nobody translated.');
  });
});

describe('serverTextAr, sentences with a number or a name in them', () => {
  it('counts minutes the Arabic way', () => {
    expect(serverTextAr('Too many wrong passwords. Try again in 1 minute.')).toBe('تجاوزتم عدد المحاولات المسموح به. يُرجى المحاولة بعد دقيقة واحدة.');
    expect(serverTextAr('Too many wrong passwords. Try again in 2 minutes.')).toBe('تجاوزتم عدد المحاولات المسموح به. يُرجى المحاولة بعد دقيقتين.');
    expect(serverTextAr('Too many wrong passwords. Try again in 14 minutes.')).toBe('تجاوزتم عدد المحاولات المسموح به. يُرجى المحاولة بعد 14 دقيقة.');
  });

  it('counts days the Arabic way', () => {
    expect(serverTextAr('An excuse can be sent up to 7 days after the absence. For an older one, please contact the school.')).toBe('يمكن إرسال العذر خلال 7 أيام من الغياب. وللأعذار الأقدم، يُرجى التواصل مع المدرسة.');
    expect(serverTextAr('One excuse can cover at most 14 days.')).toBe('لا يغطي العذر الواحد أكثر من 14 يومًا.');
  });

  it('keeps the numbers, times and names it was given', () => {
    expect(serverTextAr('Overlaps period 2 (09:00–09:45).')).toBe('تتداخل مع الحصة 2 (من 09:00 إلى 09:45).');
    expect(serverTextAr('Student code S-104 is already used.')).toBe('كود الطالب S-104 مستخدم بالفعل.');
    expect(serverTextAr('Check the date of birth: the student would be 31 years old.')).toBe('يُرجى مراجعة تاريخ الميلاد؛ فعمر الطالب وفقه 31 سنة.');
  });

  it('names what is missing, in the words of the fixed vocabulary', () => {
    expect(serverTextAr('Add the student’s photo and birth certificate.')).toBe('يُرجى إضافة صورة الطالب وشهادة الميلاد.');
    expect(serverTextAr('Add the birth certificate.')).toBe('يُرجى إضافة شهادة الميلاد.');
    expect(serverTextAr('This student already has a mother.')).toBe('تم تسجيل أم لهذا الطالب بالفعل.');
    expect(serverTextAr('Teacher not found in this school.')).toBe('لم يتم العثور على المعلم في هذه المدرسة.');
  });

  it('says the rules on form fields', () => {
    expect(serverTextAr('Enter a valid email address.')).toBe('أدخلوا عنوان بريد إلكتروني صحيحًا.');
    expect(serverTextAr('startTime must look like 08:00')).toBe('يجب كتابة «startTime» بصيغة مثل 08:00.');
    expect(serverTextAr('fromDate must look like 2026-09-30')).toBe('يجب كتابة «fromDate» بصيغة مثل 2026-09-30.');
  });

  it('says a switched-off service with or without the school, by its Arabic name', () => {
    expect(serverTextAr('Messaging isn’t switched on for this school.')).toBe('خدمة «المراسلات» غير مفعّلة لهذه المدرسة.');
    expect(serverTextAr('Messaging isn’t switched on.')).toBe('خدمة «المراسلات» غير مفعّلة.');
    expect(serverTextAr('Transport isn’t available yet.')).toBe('خدمة «النقل المدرسي» غير متاحة بعد.');
    expect(serverTextAr('Turn off Canteen & wallet first. It needs Payments & fees.')).toBe('يُرجى إيقاف خدمة «المقصف والمحفظة» أولًا، فهي تحتاج إلى خدمة «المدفوعات والرسوم».');
  });

  it('says the body of a parent’s excuse, a meeting and an early departure for staff', () => {
    expect(serverTextAr('Salma Gamal (4-A): sick, 2026-10-01.')).toBe('Salma Gamal (4-A): مرض، 2026-10-01.');
    expect(serverTextAr('Salma Gamal: family, 2026-10-01 to 2026-10-03. “Travelling”')).toBe('Salma Gamal: ظرف عائلي، من 2026-10-01 إلى 2026-10-03. “Travelling”');
    expect(serverTextAr('Salma Gamal (4-A): appointment, 2026-10-01.')).toBe('Salma Gamal (4-A): موعد، 2026-10-01.');
    expect(serverTextAr('2026-10-20 at 14:20, Room A.')).toBe('يوم 2026-10-20 الساعة 14:20، Room A.');
    expect(serverTextAr('2026-10-20 at 14:20, Room 2.1. “About the trip”')).toBe('يوم 2026-10-20 الساعة 14:20، Room 2.1. “About the trip”');
    expect(serverTextAr('The time is free again.')).toBe('أصبح هذا الموعد متاحًا من جديد.');
    expect(serverTextAr('Salma Gamal left early')).toBe('انصراف مبكر: Salma Gamal');
    expect(serverTextAr('Went out through the gate at 10:15 without a dismissal.')).toBe('انصراف من البوابة الساعة 10:15 دون إذن انصراف.');
    expect(serverTextAr('New message from Dina Farouk about Salma')).toBe('رسالة جديدة من Dina Farouk بخصوص Salma');
  });

  it('says the urgent absence, in both of its forms, without guessing anyone’s gender', () => {
    const call = 'Call the parents to find out where Salma is: Dina +201005550192, Amr.';
    expect(serverTextAr(`Salma Gamal (4-A) didn’t come to school and the parents said they don’t know where the child is. ${call}`)).toBe(
      'Salma Gamal (4-A): غياب عن المدرسة، وأفاد أولياء الأمور بأنهم لا يعلمون مكان وجود الطالب. يُرجى الاتصال بأولياء الأمور لمعرفة مكان وجود Salma: Dina +201005550192, Amr.',
    );
    expect(serverTextAr('Salma Gamal didn’t come to school and the parents didn’t answer within 30 minutes. Call the parents to find out where Salma is: no number on file.')).toBe(
      'Salma Gamal: غياب عن المدرسة، ولم يرد أولياء الأمور خلال 30 دقيقة. يُرجى الاتصال بأولياء الأمور لمعرفة مكان وجود Salma: لا يوجد رقم مسجّل.',
    );
    expect(serverTextAr(`Salma Gamal didn’t come to school and the parents didn’t answer within 15 minutes. ${call} A parent has since replied that they know about it.`)).toBe(
      'Salma Gamal: غياب عن المدرسة، ولم يرد أولياء الأمور خلال 15 دقيقة. يُرجى الاتصال بأولياء الأمور لمعرفة مكان وجود Salma: Dina +201005550192, Amr. وقد أفاد أحد أولياء الأمور لاحقًا بأنه على علم بالغياب.',
    );
  });

  it('says what staff read in their notifications on Today, without guessing anyone’s gender', () => {
    expect(serverTextAr('URGENT: Salma Gamal isn’t at school and the parents don’t know where')).toBe('عاجل: Salma Gamal غير موجود في المدرسة، ولا يعلم أولياء الأمور مكان وجوده');
    expect(serverTextAr('URGENT: Salma Gamal isn’t at school and the parents haven’t answered')).toBe('عاجل: Salma Gamal غير موجود في المدرسة، ولم يردّ أولياء الأمور بعد');
    expect(serverTextAr('Dina Farouk sent an excuse for Salma Gamal')).toBe('عذر غياب جديد من Dina Farouk عن Salma Gamal');
    expect(serverTextAr('Dina Farouk booked a meeting about Salma Gamal')).toBe('طلب حجز مقابلة من Dina Farouk بخصوص Salma Gamal');
    expect(serverTextAr('Dina Farouk cancelled the meeting on 2026-10-20 at 14:20')).toBe('إلغاء مقابلة يوم 2026-10-20 الساعة 14:20 من Dina Farouk');
    expect(serverTextAr('Dina Farouk updated their mobile number')).toBe('Dina Farouk: تحديث رقم الهاتف');
  });
});

describe('what is wrong with a row of the import sheet', () => {
  it('names the parent, and keeps the email and the number as they were typed', () => {
    expect(serverTextAr('First name is missing.')).toBe('لم يُكتب الاسم الأول.');
    expect(serverTextAr('Mother name is missing.')).toBe('لم يُكتب اسم الأم.');
    expect(serverTextAr('Father email “ali@” isn’t a valid email address.')).toBe('البريد الإلكتروني الخاص بالأب «ali@» غير صحيح.');
    expect(serverTextAr('Guardian mobile “0100 123” needs the country code, like +201001234567.')).toBe('رقم الهاتف الخاص بالوصي «0100 123» ينقصه كود الدولة، مثل +201001234567.');
    expect(serverTextAr('There is no class called “4-Z”. Add it first or fix the name.')).toBe('لا يوجد فصل باسم «4-Z». يُرجى إضافته أولًا أو تصحيح الاسم.');
  });
});

describe('every sentence the API can answer with', () => {
  // Only gateways (the readers) ever see these; nobody reads them on a screen.
  const GATEWAY_ONLY = new Set(['Gateway credentials missing.', 'Unknown gateway or wrong secret.']);
  const ARABIC = /[؀-ۿ]/;

  it('is found in the API’s source', () => {
    // If this drops, the reader below has stopped finding messages and the next test would pass for nothing.
    expect(serverMessages().length).toBeGreaterThan(250);
  });

  it('has an Arabic form on the dashboard', () => {
    const missing = serverMessages()
      .filter((m) => !GATEWAY_ONLY.has(m.text))
      .filter((m) => !fillings(m.text).some((sample) => ARABIC.test(serverTextAr(sample)) && serverTextAr(sample) !== sample))
      .map((m) => `${m.file}: ${m.text}`);
    expect(missing).toEqual([]);
  });
});

describe('the sentences the server writes for staff', () => {
  const lesson = { cls: 'Prep 1/2', subject: 'Islamic Studies', period: 2 };
  const samples: { [K in keyof typeof staffText]: string[] } = {
    noReader: [staffText.noReader('Science lab', lesson)],
    readerOffline: [staffText.readerOffline('Room 302', lesson)],
    readerSilent: [staffText.readerSilent('Gate A'), staffText.readerSilent('R204', 'Room 204')],
    lowBattery: [staffText.lowBattery('Farida Mansour', 15)],
    notJoined: [staffText.notJoined('Omar Ali', '09:45', lesson, 'Room 204')],
    missedLesson: [staffText.missedLesson('Omar Ali', '09:45', lesson)],
    partOfLesson: [staffText.partOfLesson('Omar Ali', lesson, 40)],
    wentOut: [staffText.wentOut('Omar Ali', '10:15')],
    urgentTitle: [staffText.urgentTitle('Omar Ali', 'UNKNOWN'), staffText.urgentTitle('Omar Ali', 'NO_ANSWER')],
    registerNotTaken: [staffText.registerNotTaken(lesson, 'Hana Nabil'), staffText.registerNotTaken(lesson, null)],
  };

  it('puts a class and a subject with spaces each in its place', () => {
    expect(serverTextAr(staffText.missedLesson('Omar Ali', '09:45', lesson))).toBe('Omar Ali: وصول الساعة 09:45، دون حضور حصة Islamic Studies لفصل Prep 1/2 (الحصة 2).');
    expect(serverTextAr(staffText.noReader('Science lab', { cls: '5/1', subject: 'Science', period: 5 }))).toBe('لا يوجد جهاز قراءة أساور في Science lab. يُرجى تسجيل حضور حصة Science لفصل 5/1 (الحصة 5) يدويًا.');
    expect(serverTextAr(staffText.readerOffline('Room 302', { cls: '5/2', subject: 'Math', period: 3 }))).toBe('كان جهاز قراءة الأساور في Room 302 غير متصل. يُرجى تسجيل حضور حصة Math لفصل 5/2 (الحصة 3) يدويًا.');
  });

  it('words the register reminder with and without a teacher', () => {
    expect(serverTextAr(staffText.registerNotTaken(lesson, 'Hana Nabil'))).toBe('لم يُرصد حضور حصة Islamic Studies لفصل Prep 1/2 (الحصة 2) بعد، وهي من حصص Hana Nabil.');
    expect(serverTextAr(staffText.registerNotTaken(lesson, null))).toBe('لم يُرصد حضور حصة Islamic Studies لفصل Prep 1/2 (الحصة 2) بعد.');
  });

  it('says every one of them in Arabic', () => {
    for (const text of Object.values(samples).flat()) {
      const out = serverTextAr(text);
      expect(out, text).not.toBe(text);
      expect(out, text).toMatch(/[؀-ۿ]/);
    }
  });

  it('never says strap or gateway to anyone', () => {
    const readersOnly = new Set(['Gateway credentials missing.', 'Unknown gateway or wrong secret.']);
    const texts = [...Object.values(samples).flat(), ...serverMessages().map((m) => m.text).filter((t) => !readersOnly.has(t))];
    // What a ${placeholder} holds is code, not words.
    expect(texts.filter((t) => /\b(strap|gateway)s?\b/i.test(t.replace(/\$\{[^}]*\}/g, '')))).toEqual([]);
  });
});
