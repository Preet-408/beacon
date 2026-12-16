import { describe, expect, it } from 'vitest';
import {
  formatMemberEventTitle,
  isRedundantCalendarLabel,
  memberNameAliases,
} from './event-display';

describe('memberNameAliases', () => {
  it('returns canonical kid aliases longest-first for Gurbaaz and Gurnaaz', () => {
    expect(memberNameAliases('Gurbaaz')).toEqual(['Gurbaaz', 'baazi', 'baaz']);
    expect(memberNameAliases('Gurnaaz')).toEqual(['Gurnaaz', 'naazi', 'naaz']);
    expect(memberNameAliases('Family')).toEqual(['Family']);
    expect(memberNameAliases('')).toEqual([]);
  });
});

describe('formatMemberEventTitle', () => {
  it('strips redundant child-name prefixes and trailing tags inside that child\'s column', () => {
    expect(formatMemberEventTitle('Baazi - Dress-up: Jingle Bell Rock', 'Gurbaaz')).toBe(
      'Dress-up: Jingle Bell Rock',
    );
    expect(formatMemberEventTitle('Baaz - Soccer Practice', 'Gurbaaz')).toBe('Soccer Practice');
    expect(formatMemberEventTitle('Naaz - Holiday Spirit Week', 'Gurnaaz')).toBe(
      'Holiday Spirit Week',
    );
    expect(formatMemberEventTitle('Buttered Noodles (Gurnaaz)', 'Gurnaaz')).toBe(
      'Buttered Noodles',
    );
    expect(formatMemberEventTitle('Hot Lunch (Gurbaaz)', 'Gurbaaz')).toBe('Hot Lunch');
    expect(formatMemberEventTitle('Naaz - Buttered Noodles (Gurnaaz)', 'Gurnaaz')).toBe(
      'Buttered Noodles',
    );
  });

  it('keeps unrelated names, other children\'s names, and guards against empty titles', () => {
    expect(formatMemberEventTitle('Pick up Baaz', 'Gurnaaz')).toBe('Pick up Baaz');
    expect(formatMemberEventTitle('SJ Campus - Step Up / Preview Days', 'Family')).toBe(
      'SJ Campus - Step Up / Preview Days',
    );
    expect(formatMemberEventTitle('Naaz - ', 'Gurnaaz')).toBe('Naaz - ');
    expect(formatMemberEventTitle('Baazi - Dress-up: Jingle Bell Rock')).toBe(
      'Baazi - Dress-up: Jingle Bell Rock',
    );
  });
});

describe('isRedundantCalendarLabel', () => {
  it('hides BAAZ/NAAZ and matching member calendar eyebrows inside their own column', () => {
    expect(isRedundantCalendarLabel('BAAZ', 'Gurbaaz')).toBe(true);
    expect(isRedundantCalendarLabel('Baazi', 'Gurbaaz')).toBe(true);
    expect(isRedundantCalendarLabel("Gurbaaz's Calendar", 'Gurbaaz')).toBe(true);
    expect(isRedundantCalendarLabel('NAAZ', 'Gurnaaz')).toBe(true);
    expect(isRedundantCalendarLabel('Gurnaaz', 'Gurnaaz')).toBe(true);
    expect(isRedundantCalendarLabel('Family', 'Family')).toBe(true);
  });

  it('keeps distinct source calendars visible inside a member column', () => {
    expect(isRedundantCalendarLabel('Family Hub', 'Family')).toBe(false);
    expect(isRedundantCalendarLabel('Soccer Team', 'Gurbaaz')).toBe(false);
    expect(isRedundantCalendarLabel('Dance Studio', 'Gurnaaz')).toBe(false);
  });
});
