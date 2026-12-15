import { useMemo } from 'react';
import { startOfDay } from 'date-fns';
import { localDayKey } from '../api/date-keys';
import { CalendarEvent } from '../types';
import { FamilyMember } from '../types/family';
import { eventOccupiedDayKeys } from '../utils/month-grid';

export interface FamilyEventsMap {
  /** Events keyed by member ID */
  byMember: Map<string, CalendarEvent[]>;
  /** Events with no matching family member */
  other: CalendarEvent[];
}

const APPLIANCE_CALENDAR_RE =
  /(?:^|[^a-z0-9])(dyson|air[_\s-]?purifier|purifier|thermostat|ecobee|hvac|sprinkler|irrigation|rachio|dreame|roomba|vacuum|humidifier|dehumidifier|water[_\s-]?heater|dishwasher|washer|dryer|pool[_\s-]?pump|ev[_\s-]?charger)(?:$|[^a-z0-9])/;
const SCHEDULE_TOKEN_RE = /(?:^|[^a-z0-9])(schedule|timer|fan)(?:$|[^a-z0-9])/;

/**
 * Identifies Home Assistant appliance/device schedule calendars (e.g.
 * "Dyson Air Purifier Schedule") so they do not pollute the dashboard's
 * unassigned "Other" row unless explicitly linked to a family member.
 */
export function isApplianceScheduleCalendar(calendarId: string, calendarName = ''): boolean {
  const combined = `${calendarId} ${calendarName}`.toLowerCase();
  if (!APPLIANCE_CALENDAR_RE.test(combined)) return false;
  return SCHEDULE_TOKEN_RE.test(combined) || combined.includes('dyson');
}

/**
 * Groups a given day's calendar events (including multi-day spans covering
 * that day) by family member using their primary calendar and any additional
 * calendars. A calendar linked to several members contributes its events to
 * each of those members, once per column. Unmatched non-appliance events go
 * into `other`.
 */
export function groupFamilyEvents(
  events: CalendarEvent[],
  members: FamilyMember[],
  referenceDate: Date = new Date(),
): FamilyEventsMap {
  const dayKey = localDayKey(startOfDay(referenceDate));
  const todayEvents = events.filter((e) => eventOccupiedDayKeys(e).includes(dayKey));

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
    if (memberIds.length === 0) {
      if (!isApplianceScheduleCalendar(event.calendarId, event.calendarName)) {
        other.push(event);
      }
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
    if (!matched && !isApplianceScheduleCalendar(event.calendarId, event.calendarName)) {
      other.push(event);
    }
  }

  // Sort each member's events by start time
  for (const evts of byMember.values()) {
    evts.sort((a, b) => a.start.localeCompare(b.start));
  }
  other.sort((a, b) => a.start.localeCompare(b.start));

  return { byMember, other };
}

export function useFamilyEvents(
  events: CalendarEvent[],
  members: FamilyMember[],
  referenceDate: Date = new Date(),
): FamilyEventsMap {
  return useMemo(
    () => groupFamilyEvents(events, members, referenceDate),
    [events, members, referenceDate],
  );
}
