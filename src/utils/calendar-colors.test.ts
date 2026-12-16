import { describe, it, expect } from 'vitest';
import {
  GURBAAZ_COLOR,
  GURNAAZ_COLOR,
  matchPersonColorRule,
  resolvePersonColor,
  resolveMemberColor,
  resolveMemberMonogram,
  normalizeMembersColors,
  resolveEventColor,
} from './calendar-colors';
import { resolveCalendarColor, getPastelColor, getFullColor } from '../types';

describe('kid/person color mapping (single source of truth)', () => {
  it('maps Gurbaaz and Baaz aliases to blue (#3b82f6)', () => {
    expect(GURBAAZ_COLOR).toBe('#3b82f6');
    expect(resolvePersonColor('Gurbaaz')).toBe(GURBAAZ_COLOR);
    expect(resolvePersonColor('Baaz')).toBe(GURBAAZ_COLOR);
    expect(resolvePersonColor('Baazi - Dress-up')).toBe(GURBAAZ_COLOR);
    expect(resolvePersonColor('calendar.baaz')).toBe(GURBAAZ_COLOR);
    expect(resolvePersonColor('calendar.gurbaaz_outlook')).toBe(GURBAAZ_COLOR);
    expect(resolvePersonColor("Baaz's Soccer")).toBe(GURBAAZ_COLOR);
  });

  it('maps Gurnaaz and Naaz aliases to pink (#ec4899)', () => {
    expect(GURNAAZ_COLOR).toBe('#ec4899');
    expect(resolvePersonColor('Gurnaaz')).toBe(GURNAAZ_COLOR);
    expect(resolvePersonColor('Naaz')).toBe(GURNAAZ_COLOR);
    expect(resolvePersonColor('calendar.naaz')).toBe(GURNAAZ_COLOR);
    expect(resolvePersonColor('calendar.gurnaaz_calendar')).toBe(GURNAAZ_COLOR);
    expect(resolvePersonColor('Naaz - Ballet')).toBe(GURNAAZ_COLOR);
  });

  it('returns null when no known kid matches or when both kids match ambiguously', () => {
    expect(resolvePersonColor('Family Hub')).toBeNull();
    expect(resolvePersonColor('calendar.family_hub')).toBeNull();
    expect(matchPersonColorRule('Baaz & Naaz Swim')).toBeNull();
    expect(resolvePersonColor('Gurbaaz and Gurnaaz')).toBeNull();
  });

  it('provides hand-picked pastel and full colors for Gurbaaz blue and Gurnaaz pink', () => {
    expect(getFullColor(GURBAAZ_COLOR)).toBe('#3b82f6');
    expect(getPastelColor(GURBAAZ_COLOR)).toBe('#bfdbfe');
    expect(getFullColor(GURNAAZ_COLOR)).toBe('#ec4899');
    expect(getPastelColor(GURNAAZ_COLOR)).toBe('#fbcfe8');
  });
});

describe('resolveMemberColor & normalizeMembersColors', () => {
  it('enforces Gurbaaz=blue and Gurnaaz=pink even when stored member color is stale/default', () => {
    expect(resolveMemberColor({ name: 'Gurbaaz', color: '#10b981' })).toBe(GURBAAZ_COLOR);
    expect(resolveMemberColor({ name: 'Baaz', color: '#8b5cf6' })).toBe(GURBAAZ_COLOR);
    expect(resolveMemberColor({ name: 'Gurnaaz', color: '#3b82f6' })).toBe(GURNAAZ_COLOR);
    expect(resolveMemberColor({ name: 'Naaz', color: '#10b981' })).toBe(GURNAAZ_COLOR);
    expect(resolveMemberColor({ name: 'Preet', color: '#14b8a6' })).toBe('#14b8a6');
  });

  it('normalizes member list colors while leaving non-kid members intact', () => {
    const normalized = normalizeMembersColors([
      { id: '1', name: 'Preet', color: '#10b981' },
      { id: '2', name: 'Gurbaaz', color: '#14b8a6' },
      { id: '3', name: 'Gurnaaz', color: '#3b82f6' },
    ]);
    expect(normalized.map((m) => m.color)).toEqual([
      '#10b981',
      GURBAAZ_COLOR,
      GURNAAZ_COLOR,
    ]);
  });

  it('resolves Resident Glass family monograms without Gurbaaz/Gurnaaz collisions', () => {
    expect(resolveMemberMonogram('Gurbaaz')).toBe('B');
    expect(resolveMemberMonogram('Baaz')).toBe('B');
    expect(resolveMemberMonogram('Gurnaaz')).toBe('N');
    expect(resolveMemberMonogram('Naaz')).toBe('N');
    expect(resolveMemberMonogram('Family')).toBe('F');
    expect(resolveMemberMonogram('Navi')).toBe('Nv');
    expect(resolveMemberMonogram('Preet')).toBe('P');
    expect(resolveMemberMonogram('')).toBe('?');
  });
});

describe('resolveCalendarColor with kid aliases', () => {
  it('resolves Baaz/Gurbaaz and Naaz/Gurnaaz calendars even when unlinked to members', () => {
    expect(resolveCalendarColor('calendar.baaz', 0)).toBe(GURBAAZ_COLOR);
    expect(resolveCalendarColor('calendar.naaz', 1)).toBe(GURNAAZ_COLOR);
    expect(
      resolveCalendarColor('calendar.google_1234', 2, { calendarName: 'Gurnaaz' }),
    ).toBe(GURNAAZ_COLOR);
    expect(
      resolveCalendarColor('calendar.google_5678', 3, { calendarName: 'Baaz' }),
    ).toBe(GURBAAZ_COLOR);
  });

  it('overrides a stale linked member color for Gurbaaz/Gurnaaz while respecting explicit calendarColors', () => {
    const members = [
      { name: 'Gurnaaz', color: '#3b82f6', calendar_entity: 'calendar.kid_two' },
    ];
    expect(resolveCalendarColor('calendar.kid_two', 0, { members })).toBe(GURNAAZ_COLOR);
    expect(
      resolveCalendarColor('calendar.kid_two', 0, {
        members,
        calendarColors: { 'calendar.kid_two': '#a855f7' },
      }),
    ).toBe('#a855f7');
  });
});

describe('resolveEventColor', () => {
  it('keeps kid calendar color even if title mentions the other kid', () => {
    expect(
      resolveEventColor({
        title: 'Pick up Baaz',
        calendarId: 'calendar.naaz',
        calendarName: 'Naaz',
        color: '#10b981',
      }),
    ).toBe(GURNAAZ_COLOR);
  });

  it('colors unambiguous single-kid events on shared Family Hub calendars', () => {
    expect(
      resolveEventColor({
        title: 'Baaz Soccer Practice',
        calendarId: 'calendar.family_hub',
        calendarName: 'Family Hub',
        color: '#10b981',
      }),
    ).toBe(GURBAAZ_COLOR);

    expect(
      resolveEventColor({
        title: 'Gurnaaz Piano Lesson',
        calendarId: 'calendar.family_hub',
        calendarName: 'Family Hub',
        color: '#10b981',
      }),
    ).toBe(GURNAAZ_COLOR);

    expect(
      resolveEventColor({
        title: 'Family Dinner',
        calendarId: 'calendar.family_hub',
        calendarName: 'Family Hub',
        color: '#10b981',
      }),
    ).toBe('#10b981');
  });
});
