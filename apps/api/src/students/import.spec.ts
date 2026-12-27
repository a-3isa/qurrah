import { cellText } from './import';

describe('cellText', () => {
  it.each([
    ['plain text', 'Salma', 'Salma'],
    ['a link with formatted text', { richText: [{ text: 'salma' }, { text: '@example.com' }] }, 'salma@example.com'],
    ['a link on a number', 201001234567, '201001234567'],
    ['a link left on an emptied cell', undefined, ''],
  ])('reads %s', (_, text, shown) => expect(cellText({ text })).toBe(shown));
});
