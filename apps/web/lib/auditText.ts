import type { Dict } from './strings';

const words = (key: string) => key.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/^./, (c) => c.toUpperCase());

/** A stored code in words: the role's name, the school's word for it, or `SOME_CODE` as "Some code". Anything else as written. */
function valueText(key: string, value: string, t: Dict): string {
  if (key === 'role' && t.roles[value as keyof typeof t.roles]) return t.roles[value as keyof typeof t.roles];
  if (key === 'category' && t.beh.cat[value]) return t.beh.cat[value];
  if (t.audit.values[value]) return t.audit.values[value];
  if (/^[A-Z]+(_[A-Z]+)+$/.test(value)) return words(value.toLowerCase().replace(/_/g, ' '));
  return value;
}

/** A change's details as short readable text: "Note: Spoke with the mother · Type: Early dismissal". Hides internal ids. */
export function detailsText(data: unknown, t: Dict): string {
  if (data == null || typeof data !== 'object') return data == null ? '' : String(data);
  return Object.entries(data as Record<string, unknown>)
    .filter(([k, v]) => v != null && v !== '' && !/(^id$|Id$|Ids$)/.test(k))
    .map(([k, v]) => {
      const value = Array.isArray(v) ? `${v.length}` : typeof v === 'object' ? detailsText(v, t) : typeof v === 'boolean' ? (v ? 'yes' : 'no') : typeof v === 'string' ? valueText(k, v, t) : String(v);
      return `${words(k)}: ${value}`;
    })
    .join(' · ');
}
