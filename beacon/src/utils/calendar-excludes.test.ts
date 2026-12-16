import { afterEach, describe, expect, it } from 'vitest';
import { resetRuntimeConfigCache } from '../config';
import {
  DEFAULT_CALENDAR_EXCLUDES,
  isApplianceScheduleCalendar,
  isExcludedCalendarEvent,
  resolveCalendarExcludeConfig,
} from './calendar-excludes';

afterEach(() => {
  delete window.__BEACON_CONFIG__;
  resetRuntimeConfigCache();
});

describe('calendar-excludes', () => {
  it('excludes Dyson and device/appliance schedule calendars by default', () => {
    expect(
      isApplianceScheduleCalendar('calendar.dyson_air_purifier_schedule', 'Dyson Air Purifier Schedule'),
    ).toBe(true);
    expect(
      isApplianceScheduleCalendar('calendar.dyson_fan', 'Dyson Fan'),
    ).toBe(true);
    expect(
      isApplianceScheduleCalendar('calendar.living_room_fan_schedule', 'Living Room Fan Schedule'),
    ).toBe(true);
    expect(
      isApplianceScheduleCalendar('calendar.ecobee_schedule', 'Ecobee Schedule'),
    ).toBe(true);
    expect(
      isApplianceScheduleCalendar('calendar.porch_lights_schedule', 'Porch Lights Schedule'),
    ).toBe(true);
    expect(
      isApplianceScheduleCalendar('calendar.sprinkler_schedule', 'Sprinkler Schedule'),
    ).toBe(true);
    expect(
      isApplianceScheduleCalendar('calendar.device_schedule', 'Device Schedule'),
    ).toBe(true);
  });

  it('keeps normal human and family calendars visible by default', () => {
    expect(isApplianceScheduleCalendar('calendar.school_schedule', 'School Schedule')).toBe(false);
    expect(isApplianceScheduleCalendar('calendar.work_schedule', 'Work Schedule')).toBe(false);
    expect(isApplianceScheduleCalendar('calendar.family_hub', 'Family Hub')).toBe(false);
    expect(isApplianceScheduleCalendar('calendar.baaz', 'Baaz')).toBe(false);
    expect(isApplianceScheduleCalendar('calendar.naaz', 'Naaz')).toBe(false);
  });

  it('excludes numbered "Schedule N" event titles even on a generic calendar', () => {
    expect(
      isExcludedCalendarEvent({
        calendarId: 'calendar.home',
        calendarName: 'Home',
        title: 'Dyson Fan: Schedule 1',
      }),
    ).toBe(true);
    expect(
      isExcludedCalendarEvent({
        calendarId: 'calendar.home',
        calendarName: 'Home',
        title: 'Porch Lights - Schedule 2',
      }),
    ).toBe(true);
    expect(
      isExcludedCalendarEvent({
        calendarId: 'calendar.home',
        calendarName: 'Home',
        title: 'Schedule #3',
      }),
    ).toBe(true);
  });

  it('does not exclude normal family events whose titles mention schedules without a slot number', () => {
    expect(
      isExcludedCalendarEvent({
        calendarId: 'calendar.family_hub',
        calendarName: 'Family Hub',
        title: 'School Schedule Change',
      }),
    ).toBe(false);
    expect(
      isExcludedCalendarEvent({
        calendarId: 'calendar.family_hub',
        calendarName: 'Family Hub',
        title: 'SJ Campus - PS/PK Progress Reports Home',
      }),
    ).toBe(false);
    expect(
      isExcludedCalendarEvent(
        {
          calendarId: 'calendar.family_hub',
          calendarName: 'Family Hub',
          title: 'Holiday Spirit Week',
        },
        DEFAULT_CALENDAR_EXCLUDES,
      ),
    ).toBe(false);
  });

  it('supports config-driven exclude lists from runtime config and explicit overrides', () => {
    window.__BEACON_CONFIG__ = {
      excluded_calendar_patterns: ['calendar.pool_automation', '/^auto:\\s*/i'],
    };
    resetRuntimeConfigCache();

    expect(resolveCalendarExcludeConfig().calendarPatterns?.length).toBeGreaterThan(2);
    expect(
      isExcludedCalendarEvent({
        calendarId: 'calendar.pool_automation',
        calendarName: 'Pool Automation',
        title: 'Pump Cycle',
      }),
    ).toBe(true);
    expect(
      isExcludedCalendarEvent({
        calendarId: 'calendar.home',
        calendarName: 'Home',
        title: 'Auto: Nightly Backup',
      }),
    ).toBe(true);
    // Built-in defaults still apply alongside runtime config patterns.
    expect(
      isExcludedCalendarEvent({
        calendarId: 'calendar.home',
        calendarName: 'Home',
        title: 'Dyson Fan: Schedule 1',
      }),
    ).toBe(true);
  });

  it('allows replacing built-in defaults when includeDefaults is false', () => {
    const customOnly = {
      includeDefaults: false,
      calendarPatterns: ['calendar.custom_bot'],
      titlePatterns: ['maintenance window'],
    };

    expect(
      isExcludedCalendarEvent(
        {
          calendarId: 'calendar.dyson_air_purifier_schedule',
          calendarName: 'Dyson Air Purifier Schedule',
          title: 'Dyson Fan: Schedule 1',
        },
        customOnly,
      ),
    ).toBe(false);

    expect(
      isExcludedCalendarEvent(
        {
          calendarId: 'calendar.custom_bot',
          calendarName: 'Bot',
          title: 'Run Job',
        },
        customOnly,
      ),
    ).toBe(true);

    expect(
      isExcludedCalendarEvent(
        {
          calendarId: 'calendar.home',
          calendarName: 'Home',
          title: 'Router Maintenance Window',
        },
        customOnly,
      ),
    ).toBe(true);
  });
});
