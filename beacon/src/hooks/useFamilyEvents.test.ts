import { describe, expect, it } from 'vitest';
import { CalendarEvent } from '../types';
import { FamilyMember } from '../types/family';
import { groupFamilyEvents, isApplianceScheduleCalendar } from './useFamilyEvents';

const DAY = '2026-12-07';

function member(
  id: string,
  calendar: string | undefined,
  additional: string[] = [],
): FamilyMember {
  return {
    id,
    name: id,
    avatar: '👤',
    color: '#3b82f6',
    role: 'child',
    calendar_entity: calendar,
    additional_calendar_entities: additional,
  };
}

function event(partial: Partial<CalendarEvent> & Pick<CalendarEvent, 'id' | 'calendarId'>): CalendarEvent {
  return {
    title: partial.title ?? partial.id,
    start: partial.start ?? `${DAY}T15:00:00`,
    end: partial.end ?? `${DAY}T16:00:00`,
    allDay: partial.allDay ?? false,
    calendarName: partial.calendarName ?? partial.calendarId,
    color: partial.color ?? '#10b981',
    ...partial,
  };
}

function titles(events: CalendarEvent[] | undefined): string[] {
  return (events ?? []).map((item) => item.id);
}

describe('groupFamilyEvents', () => {
  it('shows a calendar assigned to two people in both columns', () => {
    const members = [
      member('ada', 'calendar.ada'),
      member('ben', 'calendar.ben', ['calendar.family']),
      member('cleo', 'calendar.family'),
    ];
    const shared = event({ id: 'picnic', calendarId: 'calendar.family', title: 'Picnic' });
    const adaOnly = event({ id: 'piano', calendarId: 'calendar.ada', title: 'Piano', start: `${DAY}T09:00:00` });

    const { byMember, other } = groupFamilyEvents([shared, adaOnly], members, new Date(`${DAY}T12:00:00`));

    expect(titles(byMember.get('ben'))).toEqual(['picnic']);
    expect(titles(byMember.get('cleo'))).toEqual(['picnic']);
    expect(titles(byMember.get('ada'))).toEqual(['piano']);
    expect(other).toEqual([]);
  });

  it('keeps a calendar assigned to one person in that column only', () => {
    const members = [
      member('ada', 'calendar.ada'),
      member('ben', 'calendar.ben'),
    ];
    const practice = event({ id: 'practice', calendarId: 'calendar.ada' });

    const { byMember, other } = groupFamilyEvents([practice], members, new Date(`${DAY}T12:00:00`));

    expect(titles(byMember.get('ada'))).toEqual(['practice']);
    expect(titles(byMember.get('ben'))).toEqual([]);
    expect(other).toEqual([]);
  });

  it('leaves an unassigned calendar in other', () => {
    const members = [
      member('ada', 'calendar.ada'),
      member('ben', undefined),
    ];
    const school = event({ id: 'assembly', calendarId: 'calendar.school' });

    const { byMember, other } = groupFamilyEvents([school], members, new Date(`${DAY}T12:00:00`));

    expect(titles(byMember.get('ada'))).toEqual([]);
    expect(titles(byMember.get('ben'))).toEqual([]);
    expect(titles(other)).toEqual(['assembly']);
  });

  it('lists the same event once when a person links that calendar twice and the feed repeats it', () => {
    const members = [
      member('ada', 'calendar.family', ['calendar.family', 'calendar.family']),
      member('ben', 'calendar.ben', ['calendar.family']),
    ];
    const picnic = event({ id: 'picnic', calendarId: 'calendar.family', start: `${DAY}T15:00:00` });
    const repeat = { ...picnic };

    const { byMember, other } = groupFamilyEvents(
      [picnic, repeat, picnic],
      members,
      new Date(`${DAY}T12:00:00`),
    );

    expect(titles(byMember.get('ada'))).toEqual(['picnic']);
    expect(titles(byMember.get('ben'))).toEqual(['picnic']);
    expect(other).toEqual([]);
  });

  it('keeps two different events on a shared calendar, in start order, in each column', () => {
    const members = [
      member('ada', 'calendar.family'),
      member('ben', 'calendar.ben', ['calendar.family']),
    ];
    const later = event({ id: 'dinner', calendarId: 'calendar.family', start: `${DAY}T18:00:00` });
    const earlier = event({ id: 'lunch', calendarId: 'calendar.family', start: `${DAY}T12:00:00` });

    const { byMember } = groupFamilyEvents([later, earlier], members, new Date(`${DAY}T08:00:00`));

    expect(titles(byMember.get('ada'))).toEqual(['lunch', 'dinner']);
    expect(titles(byMember.get('ben'))).toEqual(['lunch', 'dinner']);
  });

  it('ignores events that start on another day', () => {
    const members = [member('ada', 'calendar.ada'), member('ben', 'calendar.ada')];
    const tomorrow = event({
      id: 'tomorrow',
      calendarId: 'calendar.ada',
      start: '2026-12-08T15:00:00',
    });

    const { byMember, other } = groupFamilyEvents([tomorrow], members, new Date(`${DAY}T12:00:00`));

    expect(titles(byMember.get('ada'))).toEqual([]);
    expect(titles(byMember.get('ben'))).toEqual([]);
    expect(other).toEqual([]);
  });

  it('includes multi-day all-day events on every day they span (exclusive end)', () => {
    const members = [member('family', 'calendar.family_hub')];
    const multiDay = event({
      id: 'progress-reports',
      calendarId: 'calendar.family_hub',
      title: 'SJ Campus - PS/PK Progress Reports Home',
      allDay: true,
      start: '2026-12-14',
      end: '2026-12-18',
    });

    const onDay2 = groupFamilyEvents([multiDay], members, new Date('2026-12-15T08:00:00'));
    const onExclusiveEnd = groupFamilyEvents([multiDay], members, new Date('2026-12-18T08:00:00'));

    expect(titles(onDay2.byMember.get('family'))).toEqual(['progress-reports']);
    expect(titles(onExclusiveEnd.byMember.get('family'))).toEqual([]);
  });

  it('excludes appliance schedule calendars and "Schedule N" titles from family columns and Other', () => {
    const members = [member('ada', 'calendar.ada')];
    const dyson = event({
      id: 'dyson-1',
      calendarId: 'calendar.dyson_air_purifier_schedule',
      calendarName: 'Dyson Air Purifier Schedule',
      title: 'Dyson Fan: Schedule 1',
    });
    const numberedSchedule = event({
      id: 'fan-sched-2',
      calendarId: 'calendar.ada',
      calendarName: 'Ada',
      title: 'Bedroom Fan: Schedule 2',
    });
    const community = event({
      id: 'community-1',
      calendarId: 'calendar.community',
      calendarName: 'Community',
      title: 'School Night',
    });

    const { byMember, other } = groupFamilyEvents(
      [dyson, numberedSchedule, community],
      members,
      new Date(`${DAY}T12:00:00`),
    );
    expect(titles(byMember.get('ada'))).toEqual([]);
    expect(titles(other)).toEqual(['community-1']);
    expect(isApplianceScheduleCalendar('calendar.dyson_air_purifier_schedule', 'Dyson Air Purifier Schedule')).toBe(true);
    expect(isApplianceScheduleCalendar('calendar.school_schedule', 'School Schedule')).toBe(false);
  });

  it('supports a custom config-driven exclude list in groupFamilyEvents', () => {
    const members = [member('family', 'calendar.family_hub')];
    const customNoise = event({
      id: 'noise-1',
      calendarId: 'calendar.lawn_bot',
      calendarName: 'Lawn Bot',
      title: 'Mow Backyard',
    });
    const familyDinner = event({
      id: 'dinner-1',
      calendarId: 'calendar.family_hub',
      calendarName: 'Family Hub',
      title: 'Family Dinner',
    });

    const { byMember, other } = groupFamilyEvents(
      [customNoise, familyDinner],
      members,
      new Date(`${DAY}T12:00:00`),
      { calendarPatterns: ['calendar.lawn_bot'] },
    );
    expect(titles(byMember.get('family'))).toEqual(['dinner-1']);
    expect(other).toEqual([]);
  });

  it('handles timezone-correct local day bounds for all-day, UTC-midnight, and multi-day FAMILY events', () => {
    const previousTz = process.env.TZ;
    process.env.TZ = 'America/Los_Angeles';
    try {
      const members = [
        member('baaz', 'calendar.baaz'),
        member('family', 'calendar.family_hub'),
      ];
      const multiDayAllDay = event({
        id: 'progress-reports',
        calendarId: 'calendar.family_hub',
        calendarName: 'Family Hub',
        title: 'SJ Campus - PS/PK Progress Reports Home',
        allDay: true,
        start: '2026-12-14',
        end: '2026-12-18',
      });
      const utcMidnightAllDay = event({
        id: 'step-up-days',
        calendarId: 'calendar.family_hub',
        calendarName: 'Family Hub',
        title: 'SJ Campus - Step Up / Preview Days',
        allDay: true,
        start: '2026-12-15T00:00:00Z',
        end: '2026-12-17T00:00:00Z',
      });
      // Dec 15 7:00 PM - 9:00 PM PST = Dec 16 03:00Z - 05:00Z
      const lateEveningLocal = event({
        id: 'evening-concert',
        calendarId: 'calendar.family_hub',
        calendarName: 'Family Hub',
        title: 'Winter Concert',
        allDay: false,
        start: '2026-12-16T03:00:00Z',
        end: '2026-12-16T05:00:00Z',
      });
      // Ends exactly at local midnight Dec 15 00:00 PST -> belongs only to Dec 14
      const endsAtMidnight = event({
        id: 'monday-night',
        calendarId: 'calendar.family_hub',
        calendarName: 'Family Hub',
        title: 'Monday Night Game',
        allDay: false,
        start: '2026-12-14T20:00:00-08:00',
        end: '2026-12-15T00:00:00-08:00',
      });

      // Late Tuesday evening local (11:30 PM PST -> already Wednesday in UTC)
      const onDec15Late = groupFamilyEvents(
        [multiDayAllDay, utcMidnightAllDay, lateEveningLocal, endsAtMidnight],
        members,
        new Date('2026-12-15T23:30:00-08:00'),
      );
      expect(titles(onDec15Late.byMember.get('family'))).toEqual([
        'progress-reports',
        'step-up-days',
        'evening-concert',
      ]);

      // Dec 14 must not receive the Dec 15 UTC-midnight all-day event (no -1 day shift)
      const onDec14 = groupFamilyEvents(
        [multiDayAllDay, utcMidnightAllDay, lateEveningLocal, endsAtMidnight],
        members,
        new Date('2026-12-14T12:00:00-08:00'),
      );
      expect(titles(onDec14.byMember.get('family'))).toEqual([
        'progress-reports',
        'monday-night',
      ]);

      // Dec 17 is exclusive end of step-up-days, still inside progress-reports (14..17)
      const onDec17 = groupFamilyEvents(
        [multiDayAllDay, utcMidnightAllDay],
        members,
        new Date('2026-12-17T08:00:00-08:00'),
      );
      expect(titles(onDec17.byMember.get('family'))).toEqual(['progress-reports']);
    } finally {
      if (previousTz === undefined) delete process.env.TZ;
      else process.env.TZ = previousTz;
    }
  });

  it('routes unassigned Everyone / Family Hub events to the Family column when present', () => {
    const members = [
      member('baaz', 'calendar.baaz'),
      member('family', 'calendar.sikh'),
    ];
    const everyoneEvent = event({
      id: 'everyone-1',
      calendarId: 'calendar.family_hub',
      calendarName: 'Family Hub',
      title: 'SJ Campus - Step Up / Preview Days',
      allDay: true,
      start: '2026-12-15',
      end: '2026-12-16',
    });

    const { byMember, other } = groupFamilyEvents(
      [everyoneEvent],
      members,
      new Date('2026-12-15T09:00:00'),
    );
    expect(titles(byMember.get('family'))).toEqual(['everyone-1']);
    expect(other).toEqual([]);
  });
});
