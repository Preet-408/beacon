import { describe, it, expect } from 'vitest';
import { CalendarEvent } from '../types';
import { GURBAAZ_COLOR, GURNAAZ_COLOR } from './calendar-colors';
import {
  getEventDedupeKey,
  getCalendarProvider,
  deduplicateEvents,
} from './event-dedupe';

function makeEvent(overrides: Partial<CalendarEvent> = {}): CalendarEvent {
  return {
    id: 'evt-1',
    title: 'Soccer Practice',
    start: '2026-11-16T16:00:00-08:00',
    end: '2026-11-16T17:00:00-08:00',
    allDay: false,
    calendarId: 'calendar.family_hub',
    calendarName: 'Family Hub',
    color: '#10b981',
    hasStableId: true,
    ...overrides,
  };
}

describe('getEventDedupeKey', () => {
  it('normalizes title whitespace and case', () => {
    const a = makeEvent({ title: '  Soccer   Practice ' });
    const b = makeEvent({ title: 'soccer practice' });
    expect(getEventDedupeKey(a)).toBe(getEventDedupeKey(b));
  });

  it('matches equivalent instants across timezone representations (Google offset vs Outlook UTC)', () => {
    const google = makeEvent({
      start: '2026-11-16T16:00:00-08:00',
      end: '2026-11-16T17:00:00-08:00',
    });
    const outlook = makeEvent({
      start: '2026-11-17T00:00:00.000Z',
      end: '2026-11-17T01:00:00Z',
    });
    expect(getEventDedupeKey(google)).toBe(getEventDedupeKey(outlook));
  });

  it('keeps timed and all-day events distinct even on the same date', () => {
    const timed = makeEvent({
      allDay: false,
      start: '2026-11-16T00:00:00',
      end: '2026-11-17T00:00:00',
    });
    const allDay = makeEvent({
      allDay: true,
      start: '2026-11-16',
      end: '2026-11-17',
    });
    expect(getEventDedupeKey(timed)).not.toBe(getEventDedupeKey(allDay));
  });
});

describe('getCalendarProvider', () => {
  it('detects Outlook dual-write calendars vs Google/HA calendars', () => {
    expect(getCalendarProvider('calendar.outlook_baaz', 'Outlook Baaz')).toBe('outlook');
    expect(getCalendarProvider('calendar.o365_family', 'Family')).toBe('outlook');
    expect(getCalendarProvider('calendar.hp_frame_calendar', 'HP Photo Frame')).toBe('outlook');
    expect(getCalendarProvider('calendar.google_baaz', 'Baaz')).toBe('google');
    expect(getCalendarProvider('calendar.family_hub', 'Family Hub')).toBe('ha');
    expect(getCalendarProvider('beacon-local', 'Beacon')).toBe('local');
  });
});

describe('deduplicateEvents', () => {
  it('prefers Google over Outlook when the same event is dual-written', () => {
    const outlookCopy = makeEvent({
      id: 'outlook-uid-1',
      calendarId: 'calendar.outlook_family_hub',
      calendarName: 'Outlook Family Hub',
      color: '#f97316',
      start: '2026-11-17T00:00:00Z',
      end: '2026-11-17T01:00:00Z',
    });
    const googleCopy = makeEvent({
      id: 'google-uid-1',
      calendarId: 'calendar.family_hub',
      calendarName: 'Family Hub',
      color: '#10b981',
      start: '2026-11-16T16:00:00-08:00',
      end: '2026-11-16T17:00:00-08:00',
    });

    const result = deduplicateEvents([outlookCopy, googleCopy]);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('google-uid-1');
    expect(result[0].calendarId).toBe('calendar.family_hub');
    expect(result[0].color).toBe('#10b981');
  });

  it('prefers the kid calendar over Family Hub and keeps Gurbaaz blue / Gurnaaz pink', () => {
    const hubCopy = makeEvent({
      id: 'hub-1',
      title: 'Piano Recital',
      calendarId: 'calendar.family_hub',
      calendarName: 'Family Hub',
      color: '#10b981',
    });
    const naazCopy = makeEvent({
      id: 'naaz-1',
      title: 'Piano Recital',
      calendarId: 'calendar.naaz',
      calendarName: 'Naaz',
      color: '#14b8a6', // stale/wrong initial color
    });

    const result = deduplicateEvents([hubCopy, naazCopy]);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('naaz-1');
    expect(result[0].calendarId).toBe('calendar.naaz');
    expect(result[0].color).toBe(GURNAAZ_COLOR);
  });

  it('prefers Google event identity while taking kid color when Google Family Hub + Outlook Baaz collide', () => {
    const googleHub = makeEvent({
      id: 'hub-google-1',
      title: 'Practice',
      calendarId: 'calendar.family_hub',
      calendarName: 'Family Hub',
      color: '#10b981',
    });
    const outlookBaaz = makeEvent({
      id: 'outlook-baaz-1',
      title: 'Practice',
      calendarId: 'calendar.outlook_baaz',
      calendarName: 'Outlook Baaz',
      color: GURBAAZ_COLOR,
      description: 'Bring cleats',
    });

    const result = deduplicateEvents([outlookBaaz, googleHub]);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('hub-google-1');
    expect(result[0].calendarId).toBe('calendar.family_hub');
    expect(result[0].color).toBe(GURBAAZ_COLOR);
    expect(result[0].description).toBe('Bring cleats');
    expect(result[0].sourceCalendarIds).toEqual([
      'calendar.family_hub',
      'calendar.outlook_baaz',
    ]);
  });

  it('keeps distinct events separate (different title, time, or all-day status)', () => {
    const baazEvent = makeEvent({
      id: 'baaz-1',
      title: 'Gurbaaz Taekwondo',
      calendarId: 'calendar.baaz',
      calendarName: 'Baaz',
    });
    const naazEvent = makeEvent({
      id: 'naaz-1',
      title: 'Gurnaaz Dance',
      calendarId: 'calendar.naaz',
      calendarName: 'Naaz',
    });
    const allDayEvent = makeEvent({
      id: 'allday-1',
      title: 'No School',
      allDay: true,
      start: '2026-11-16',
      end: '2026-11-17',
      calendarId: 'calendar.family_hub',
      calendarName: 'Family Hub',
    });

    const result = deduplicateEvents([baazEvent, naazEvent, allDayEvent]);
    expect(result).toHaveLength(3);
    expect(result[0].color).toBe(GURBAAZ_COLOR);
    expect(result[1].color).toBe(GURNAAZ_COLOR);
  });

  it('is idempotent when called multiple times', () => {
    const events = [
      makeEvent({ id: '1', calendarId: 'calendar.family_hub', calendarName: 'Family Hub' }),
      makeEvent({ id: '2', calendarId: 'calendar.baaz', calendarName: 'Baaz' }),
      makeEvent({ id: '3', calendarId: 'calendar.outlook_baaz', calendarName: 'Outlook Baaz' }),
    ];
    const once = deduplicateEvents(events);
    const twice = deduplicateEvents(once);
    expect(twice).toEqual(once);
  });
});
