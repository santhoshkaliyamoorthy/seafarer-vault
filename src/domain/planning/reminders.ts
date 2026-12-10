/**
 * Expiry reminder schedule for local notifications. Pure.
 *
 * Notification text never contains document numbers or personal details,
 * because it can appear on a locked screen.
 */
import { fromDayNumber, toDayNumber } from '@/src/domain/seatime/seaTimeEngine';

import type { PlannerDoc } from './renewalPlanner';

export interface Reminder {
  id: string;
  /** Local date the reminder fires (at REMINDER_HOUR local time). */
  date: string;
  title: string;
  body: string;
  documentId: string;
}

export const REMINDER_HOUR = 9;
/** iOS keeps at most 64 pending local notifications per app; leave headroom. */
export const MAX_SCHEDULED = 60;

function whenText(days: number): string {
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  return `in ${days} days`;
}

export function reminderSchedule(docs: PlannerDoc[], offsets: number[], asOf: string): Reminder[] {
  const today = toDayNumber(asOf);
  const out: Reminder[] = [];
  const offs = [...new Set(offsets.filter((n) => Number.isInteger(n) && n >= 0))].sort((a, b) => b - a);
  for (const d of docs) {
    if (d.status !== 'ACTIVE') continue;
    const dues: [string, string | null][] = [
      ['expires', d.validity_kind === 'EXPIRES' ? d.expiry_date : null],
      ['is due for revalidation', d.revalidation_due],
      ['refresher training is due', d.refresher_due],
    ];
    for (const [verb, due] of dues) {
      if (!due) continue;
      const dueN = toDayNumber(due);
      for (const off of offs) {
        const fire = dueN - off;
        if (fire < today) continue;
        const label = verb === 'refresher training is due' ? `${d.name}: refresher training is due ${whenText(off)}` : `${d.name} ${verb} ${whenText(off)}`;
        out.push({ id: `${d.id}:${verb}:${off}`, date: fromDayNumber(fire), title: 'Document reminder', body: `${label} (${due}).`, documentId: d.id });
      }
    }
  }
  // Soonest first; anything beyond the platform limit is scheduled on a later app launch.
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)).slice(0, MAX_SCHEDULED);
}
