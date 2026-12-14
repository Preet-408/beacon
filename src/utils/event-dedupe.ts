import { CalendarEvent } from '../types';
import {
  ColorMemberRef,
  findMemberForCalendar,
  resolveEventColor,
  resolvePersonColor,
} from './calendar-colors';

export type CalendarProvider = 'google' | 'ha' | 'local' | 'outlook';

export interface DedupeOptions {
  members?: readonly ColorMemberRef[];
  calendarColors?: Record<string, string>;
}

const OUTLOOK_RE = /(?:^|[^a-z0-9])(outlook|o365|office365|office_365|microsoft|exchange|hotmail|live|hp_?frame|photo_?frame)(?:$|[^a-z0-9])/;
const GOOGLE_RE = /(?:^|[^a-z0-9])(google|gcal|gmail)(?:$|[^a-z0-9])/;

export function getCalendarProvider(calendarId: string, calendarName = ''): CalendarProvider {
  const combined = `${calendarId} ${calendarName}`.toLowerCase();
  if (OUTLOOK_RE.test(combined) || combined.includes('outlook') || combined.includes('o365')) {
    return 'outlook';
  }
  if (calendarId === 'beacon-local') {
    return 'local';
  }
  if (GOOGLE_RE.test(combined)) {
    return 'google';
  }
  return 'ha';
}

function getProviderRank(provider: CalendarProvider): number {
  switch (provider) {
    case 'google':
      return 3;
    case 'ha':
      return 2;
    case 'local':
      return 1;
    case 'outlook':
      return 0;
  }
}

export function isKidCalendar(
  calendarId: string,
  calendarName: string,
  members?: readonly ColorMemberRef[],
): boolean {
  if (resolvePersonColor(calendarId) || resolvePersonColor(calendarName)) {
    return true;
  }
  return findMemberForCalendar(calendarId, members)?.role === 'child';
}

function normalizeTitle(title: string): string {
  return title.trim().replace(/\s+/g, ' ').toLowerCase();
}

function normalizeEventBound(value: string, allDay: boolean): string {
  const trimmed = value.trim();
  if (allDay) {
    return trimmed.slice(0, 10);
  }
  const ms = Date.parse(trimmed);
  return Number.isFinite(ms) ? String(ms) : trimmed;
}

/**
 * Computes a canonical dedupe key for an event across multiple calendars:
 * normalized title + allDay flag + normalized start + normalized end.
 * Timed instants with equivalent UTC/offset timestamps produce the same key.
 */
export function getEventDedupeKey(event: Pick<CalendarEvent, 'title' | 'start' | 'end' | 'allDay'>): string {
  return [
    normalizeTitle(event.title),
    event.allDay ? 'allday' : 'timed',
    normalizeEventBound(event.start, event.allDay),
    normalizeEventBound(event.end, event.allDay),
  ].join('|');
}

function compareCandidates(
  a: CalendarEvent,
  b: CalendarEvent,
  members?: readonly ColorMemberRef[],
): number {
  const providerDiff =
    getProviderRank(getCalendarProvider(b.calendarId, b.calendarName)) -
    getProviderRank(getCalendarProvider(a.calendarId, a.calendarName));
  if (providerDiff !== 0) return providerDiff;

  const kidDiff =
    Number(isKidCalendar(b.calendarId, b.calendarName, members)) -
    Number(isKidCalendar(a.calendarId, a.calendarName, members));
  if (kidDiff !== 0) return kidDiff;

  const stableDiff =
    Number(b.hasStableId !== false) - Number(a.hasStableId !== false);
  if (stableDiff !== 0) return stableDiff;

  const detailScore = (e: CalendarEvent) =>
    (e.description?.trim() ? 1 : 0) + (e.location?.trim() ? 1 : 0);
  return detailScore(b) - detailScore(a);
}

/**
 * Deduplicates events that appear across multiple calendars (e.g., Google + Outlook
 * dual-write, or Family Hub + kid calendar).
 *
 * Winner selection:
 * - Event copy: prefers Google/primary HA calendars over Outlook dual-writes,
 *   then kid calendars over shared/family hub calendars.
 * - Color: prefers a kid calendar's color when any duplicate copy belongs to a kid
 *   calendar (so Google Family Hub + Outlook Baaz keeps the Google event while
 *   rendering in Gurbaaz's blue).
 */
export function deduplicateEvents(
  events: readonly CalendarEvent[],
  options?: DedupeOptions,
): CalendarEvent[] {
  if (events.length === 0) return [];

  const groups = new Map<string, CalendarEvent[]>();
  const orderedKeys: string[] = [];

  for (const event of events) {
    const key = getEventDedupeKey(event);
    const existing = groups.get(key);
    if (existing) {
      existing.push(event);
    } else {
      groups.set(key, [event]);
      orderedKeys.push(key);
    }
  }

  const members = options?.members;
  const deduped: CalendarEvent[] = [];

  for (const key of orderedKeys) {
    const group = groups.get(key)!;
    if (group.length === 1) {
      const single = group[0];
      const color = resolveEventColor(single, options);
      deduped.push(color === single.color ? single : { ...single, color });
      continue;
    }

    const sorted = [...group].sort((a, b) => compareCandidates(a, b, members));
    const winner = sorted[0];

    const kidCandidates = sorted.filter((c) =>
      isKidCalendar(c.calendarId, c.calendarName, members),
    );
    const colorSource = kidCandidates[0] ?? winner;
    const color = resolveEventColor(colorSource, options);

    const description =
      winner.description || sorted.find((c) => c.description)?.description;
    const location =
      winner.location || sorted.find((c) => c.location)?.location;

    const sourceCalendarIds: string[] = [];
    const pushCalId = (id: string) => {
      if (!sourceCalendarIds.includes(id)) sourceCalendarIds.push(id);
    };
    pushCalId(winner.calendarId);
    for (const c of kidCandidates) {
      pushCalId(c.calendarId);
      for (const s of c.sourceCalendarIds || []) pushCalId(s);
    }
    for (const c of sorted) {
      pushCalId(c.calendarId);
      for (const s of c.sourceCalendarIds || []) pushCalId(s);
    }

    deduped.push({
      ...winner,
      color,
      ...(description !== undefined ? { description } : {}),
      ...(location !== undefined ? { location } : {}),
      sourceCalendarIds,
    });
  }

  return deduped;
}
