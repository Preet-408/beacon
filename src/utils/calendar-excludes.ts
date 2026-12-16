import { getConfig } from '../config';
import type { CalendarEvent } from '../types';

export type CalendarExcludePattern = string | RegExp;

export interface CalendarExcludeRule {
  /** Optional human-readable label describing why the rule excludes an event. */
  label?: string;
  /** Pattern matched against `calendarId` and `calendarName`. */
  calendarPattern?: CalendarExcludePattern;
  /** Pattern matched against `event.title`. */
  titlePattern?: CalendarExcludePattern;
}

export interface CalendarExcludeConfig {
  /** Calendar entity ID or display-name patterns to exclude from family columns. */
  calendarPatterns?: readonly CalendarExcludePattern[];
  /** Event title patterns to exclude from family columns. */
  titlePatterns?: readonly CalendarExcludePattern[];
  /** Rules where all specified patterns must match. */
  rules?: readonly CalendarExcludeRule[];
  /**
   * Whether to include Beacon's built-in device/appliance schedule defaults.
   * Defaults to `true` so callers can append custom exclusions without losing
   * built-in protection. Set to `false` to replace the defaults entirely.
   */
  includeDefaults?: boolean;
}

export type CalendarExcludeInput = CalendarExcludeConfig | readonly string[];

const APPLIANCE_CALENDAR_RE =
  /(?:^|[^a-z0-9])(dyson|air[_\s-]?purifier|purifier|thermostat|ecobee|hvac|sprinkler|irrigation|rachio|dreame|roomba|vacuum|humidifier|dehumidifier|water[_\s-]?heater|dishwasher|washer|dryer|pool[_\s-]?pump|ev[_\s-]?charger|smart[_\s-]?plug|air[_\s-]?conditioner|heater|device|appliance)(?:$|[^a-z0-9])/i;

const SCHEDULE_TOKEN_RE = /(?:^|[^a-z0-9])(schedule|timer|fan|routine)(?:$|[^a-z0-9])/i;

const DEVICE_SCHEDULE_PAIR_RE =
  /(?:^|[^a-z0-9])(fan|light|lights|switch|outlet|plug|blind|blinds|shade|shades|curtain|curtains|ac|heater|device|appliance)[_\s-]+(schedule|timer)(?:$|[^a-z0-9])/i;

const DYSON_RE = /(?:^|[^a-z0-9])dyson(?:$|[^a-z0-9])/i;

/**
 * Matches numbered device/appliance schedule titles such as
 * "Dyson Fan: Schedule 1", "Porch Light - Schedule 2", or "Schedule #3"
 * without matching ordinary human titles like "School Schedule".
 */
export const DEFAULT_EXCLUDED_TITLE_PATTERNS: readonly RegExp[] = [
  /\bschedule\s*#?\d+\b/i,
];

/**
 * Built-in calendar patterns matching device/appliance schedule calendars
 * (e.g. "Dyson Air Purifier Schedule", "Living Room Fan Schedule").
 */
export const DEFAULT_EXCLUDED_CALENDAR_PATTERNS: readonly RegExp[] = [
  DYSON_RE,
  DEVICE_SCHEDULE_PAIR_RE,
];

export const DEFAULT_CALENDAR_EXCLUDES: CalendarExcludeConfig = {
  calendarPatterns: DEFAULT_EXCLUDED_CALENDAR_PATTERNS,
  titlePatterns: DEFAULT_EXCLUDED_TITLE_PATTERNS,
  rules: [],
  includeDefaults: true,
};

const REGEX_LITERAL_RE = /^\/(.+)\/([gimsuy]*)$/;

function matchesPattern(value: string, pattern: CalendarExcludePattern): boolean {
  if (!value) return false;
  if (pattern instanceof RegExp) {
    pattern.lastIndex = 0;
    return pattern.test(value);
  }
  const trimmed = pattern.trim();
  if (!trimmed) return false;
  const regexLiteral = REGEX_LITERAL_RE.exec(trimmed);
  if (regexLiteral) {
    try {
      const flags = regexLiteral[2].includes('i') ? regexLiteral[2] : `${regexLiteral[2]}i`;
      return new RegExp(regexLiteral[1], flags).test(value);
    } catch {
      // Invalid regex literal falls back to case-insensitive substring matching.
    }
  }
  return value.toLowerCase().includes(trimmed.toLowerCase());
}

function matchesCalendarExcludes(combinedCalendar: string, config: CalendarExcludeConfig): boolean {
  if (!combinedCalendar) return false;
  const calendarPatterns = config.calendarPatterns ?? [];
  if (calendarPatterns.some((pattern) => matchesPattern(combinedCalendar, pattern))) {
    return true;
  }
  if (config.includeDefaults !== false) {
    if (APPLIANCE_CALENDAR_RE.test(combinedCalendar) && SCHEDULE_TOKEN_RE.test(combinedCalendar)) {
      return true;
    }
  }
  return false;
}

/**
 * Resolves the effective exclude config by combining built-in device/appliance
 * schedule defaults with runtime config (`excluded_calendar_patterns`) and any
 * caller-provided overrides.
 */
export function resolveCalendarExcludeConfig(custom?: CalendarExcludeInput): CalendarExcludeConfig {
  const runtimePatterns = getConfig().excluded_calendar_patterns ?? [];

  if (Array.isArray(custom)) {
    const merged = [...runtimePatterns, ...custom];
    return {
      includeDefaults: true,
      calendarPatterns: [...DEFAULT_EXCLUDED_CALENDAR_PATTERNS, ...merged],
      titlePatterns: [...DEFAULT_EXCLUDED_TITLE_PATTERNS, ...merged],
      rules: [],
    };
  }

  const configObj = custom as CalendarExcludeConfig | undefined;
  const includeDefaults = configObj?.includeDefaults !== false;
  const baseCalendarPatterns: CalendarExcludePattern[] = includeDefaults
    ? [...DEFAULT_EXCLUDED_CALENDAR_PATTERNS, ...runtimePatterns]
    : [];
  const baseTitlePatterns: CalendarExcludePattern[] = includeDefaults
    ? [...DEFAULT_EXCLUDED_TITLE_PATTERNS, ...runtimePatterns]
    : [];

  return {
    includeDefaults,
    calendarPatterns: [...baseCalendarPatterns, ...(configObj?.calendarPatterns ?? [])],
    titlePatterns: [...baseTitlePatterns, ...(configObj?.titlePatterns ?? [])],
    rules: [...(configObj?.rules ?? [])],
  };
}

/**
 * Identifies Home Assistant appliance/device schedule calendars (e.g.
 * "Dyson Air Purifier Schedule", "Ecobee Schedule", "Porch Light Schedule")
 * while keeping human calendars like "School Schedule" or "Work Schedule".
 */
export function isApplianceScheduleCalendar(
  calendarId: string,
  calendarName = '',
  custom?: CalendarExcludeInput,
): boolean {
  const combined = `${calendarId} ${calendarName}`.trim();
  return matchesCalendarExcludes(combined, resolveCalendarExcludeConfig(custom));
}

/**
 * Returns true when an event should be excluded from family dashboard calendar
 * columns (member columns, Other, and fallback lists).
 */
export function isExcludedCalendarEvent(
  event: Pick<CalendarEvent, 'calendarId' | 'calendarName' | 'title'>,
  custom?: CalendarExcludeInput,
): boolean {
  const config = resolveCalendarExcludeConfig(custom);
  const calendarText = `${event.calendarId} ${event.calendarName ?? ''}`.trim();
  const titleText = (event.title ?? '').trim();

  if (matchesCalendarExcludes(calendarText, config)) {
    return true;
  }

  const titlePatterns = config.titlePatterns ?? [];
  if (titleText && titlePatterns.some((pattern) => matchesPattern(titleText, pattern))) {
    return true;
  }

  for (const rule of config.rules ?? []) {
    if (!rule.calendarPattern && !rule.titlePattern) continue;
    const calOk = rule.calendarPattern ? matchesPattern(calendarText, rule.calendarPattern) : true;
    const titleOk = rule.titlePattern ? matchesPattern(titleText, rule.titlePattern) : true;
    if (calOk && titleOk) return true;
  }

  return false;
}
