/**
 * iCalendar (RFC 5545) export of renewal tasks: an all-day "start renewal"
 * event on the start-by date and an all-day "expires" event on the due date.
 * Plain text, CRLF line endings, lines folded at 75 octets, text escaped.
 */
import type { RenewalTask } from './renewalPlanner';

export function escapeText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Folds a content line to 75 octets per RFC 5545 §3.1, without splitting a UTF-8 character. */
export function foldLine(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let cur = '';
  let curLen = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    const limit = parts.length === 0 ? 75 : 74; // continuation lines start with a space
    if (curLen + n > limit) {
      parts.push(cur);
      cur = '';
      curLen = 0;
    }
    cur += ch;
    curLen += n;
  }
  parts.push(cur);
  return parts.join('\r\n ');
}

const ymd = (d: string) => d.replace(/-/g, '');
const nextDay = (d: string) => {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + 1);
  return t.toISOString().slice(0, 10);
};

const KIND_TEXT = { EXPIRY: 'expires', REVALIDATION: 'revalidation due', REFRESHER: 'refresher training due' } as const;

export function renewalCalendar(tasks: RenewalTask[], stamp: Date): string {
  const dtstamp = stamp.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CLAXEAIQ//SeafarerVault//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  const event = (uid: string, date: string, summary: string, description: string) => {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${uid}@seafarervault.app`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART;VALUE=DATE:${ymd(date)}`,
      `DTEND;VALUE=DATE:${ymd(nextDay(date))}`,
      `SUMMARY:${escapeText(summary)}`,
      `DESCRIPTION:${escapeText(description)}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeText(summary)}`, 'TRIGGER:-PT15H', 'END:VALARM',
      'END:VEVENT',
    );
  };
  for (const t of tasks) {
    const what = `${t.name} ${KIND_TEXT[t.kind]}`;
    event(`${t.id}:start`, t.startBy, `Start renewal: ${t.name}`, `${what} on ${t.due}. Planned lead time ${t.leadDays} days plus buffer. Created by SeafarerVault.`);
    event(`${t.id}:due`, t.due, `${what}`, `Created by SeafarerVault.`);
  }
  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}
