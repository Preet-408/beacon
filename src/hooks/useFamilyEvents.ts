import { useMemo } from 'react';
import { startOfDay } from 'date-fns';
import { localDayKey } from '../api/date-keys';
import { CalendarEvent } from '../types';
import { FamilyMember } from '../types/family';
import {
  isApplianceScheduleCalendar,
  isExcludedCalendarEvent,
  resolveCalendarExcludeConfig,
  type CalendarExcludeInput,
} from '../utils/calendar-excludes';
import { eventCoversLocalDay } from '../utils/month-grid';

export { isApplianceScheduleCalendar };

export interface FamilyEventsMap {
  /** Events keyed by member ID */
  byMember: Map<string, CalendarEvent[]>;
  /** Events with no matching family member */
  other: CalendarEvent[];
}

const FAMILY_MEMBER_NAME_RE = /^(?:family|everyone)$/i;
const EVERYONE_CALENDAR_RE =
  /(?:^|[^a-z0-9])(everyone|family[_\s-]?hub|shared[_\s-]?family)(?:$|[^a-z0-9])|^calendar\.family$|^family$/i;
const EVERYONE_TITLE_RE =
  /^(?:\[\s*everyone\s*\]|\(\s*everyone\s*\)|everyone\s*[:\-–—])|\(\s*everyone\s*\)$/i;

function isEveryoneTaggedEvent(event: Pick<CalendarEvent, 'calendarId' | 'calendarName' | 'title'>): boolean {
  const calId = event.calendarId.trim();
  const calName = (event.calendarName ?? '').trim();
  if (EVERYONE_CALENDAR_RE.test(calId) || EVERYONE_CALENDAR_RE.test(calName)) {
    return true;
  }
  return EVERYONE_TITLE_RE.test((event.title ?? '').trim());
}

function compareDayEvents(a: CalendarEvent, b: CalendarEvent): number {
  if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
  return a.start.localeCompare(b.start) || a.title.localeCompare(b.title);
}

/**
 * Groups a given day's calendar events (including single-day all-day and
 * multi-day spans covering that local day) by family member using their primary
 * calendar and any additional calendars.
 *
 * - Device/appliance schedule events (config-driven exclude list + built-in
 *   defaults such as Dyson calendars and "Schedule N" titles) are excluded from
 *   all family columns and `other`.
 * - A calendar linked to several members contributes its events to each of
 *   those members, once per column.
 * - Unassigned events tagged for everyone / Family Hub route to the `Family`
 *   member column when one exists; other unmatched events go into `other`.
 */
export function groupFamilyEvents(
  events: CalendarEvent[],
  members: FamilyMember[],
  referenceDate: Date = new Date(),
  excludeConfig?: CalendarExcludeInput,
): FamilyEventsMap {
  const dayKey = localDayKey(startOfDay(referenceDate));
  const resolvedExcludes = resolveCalendarExcludeConfig(excludeConfig);
  const todayEvents = events.filter(
    (e) => eventCoversLocalDay(e, dayKey) && !isExcludedCalendarEvent(e, resolvedExcludes),
  );

  // calendarId → every member who lists that calendar (primary or additional)
  const calToMembers = new Map<string, string[]>();
  const linkCalendar = (calendarId: string | undefined, memberId: string) => {
    if (!calendarId) return;
    const linked = calToMembers.get(calendarId);
    if (!linked) {
      calToMembers.set(calendarId, [memberId]);
      return;
    }
    if (!linked.includes(memberId)) linked.push(memberId);
  };
  for (const m of members) {
    linkCalendar(m.calendar_entity, m.id);
    for (const entity of m.additional_calendar_entities || []) {
      linkCalendar(entity, m.id);
    }
  }

  const familyMember = members.find((m) => FAMILY_MEMBER_NAME_RE.test(m.name.trim()));

  const byMember = new Map<string, CalendarEvent[]>();
  const seenInColumn = new Map<string, Set<string>>();
  for (const m of members) {
    byMember.set(m.id, []);
    seenInColumn.set(m.id, new Set());
  }

  const other: CalendarEvent[] = [];

  for (const event of todayEvents) {
    const candidateIds = event.sourceCalendarIds?.length
      ? [event.calendarId, ...event.sourceCalendarIds]
      : [event.calendarId];
    const memberIds: string[] = [];
    for (const calId of candidateIds) {
      const linked = calToMembers.get(calId);
      if (!linked) continue;
      for (const memberId of linked) {
        if (!memberIds.includes(memberId)) memberIds.push(memberId);
      }
    }

    if (memberIds.length === 0 && familyMember && isEveryoneTaggedEvent(event)) {
      memberIds.push(familyMember.id);
    }

    if (memberIds.length === 0) {
      other.push(event);
      continue;
    }

    let matched = false;
    const key = `${event.calendarId}\0${event.id}\0${event.start}`;
    for (const memberId of memberIds) {
      const column = byMember.get(memberId);
      const seen = seenInColumn.get(memberId);
      if (!column || !seen) continue;
      matched = true;
      if (seen.has(key)) continue;
      seen.add(key);
      column.push(event);
    }
    if (!matched) {
      other.push(event);
    }
  }

  // Sort each column with all-day events first, then chronological start order
  for (const evts of byMember.values()) {
    evts.sort(compareDayEvents);
  }
  other.sort(compareDayEvents);

  return { byMember, other };
}

export function useFamilyEvents(
  events: CalendarEvent[],
  members: FamilyMember[],
  referenceDate: Date = new Date(),
  excludeConfig?: CalendarExcludeInput,
): FamilyEventsMap {
  return useMemo(
    () => groupFamilyEvents(events, members, referenceDate, excludeConfig),
    [events, members, referenceDate, excludeConfig],
  );
}
