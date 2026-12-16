import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { DashboardCardContext } from '../../types/dashboard-cards';
import type { CalendarEvent } from '../../types';
import type { FamilyMember } from '../../types/family';
import { FamilyCalendarCard } from './FamilyCalendarCard';

const MEMBERS: FamilyMember[] = [
  {
    id: 'm1',
    name: 'Gurbaaz',
    avatar: '🧑',
    color: '#3b82f6',
    role: 'child',
    calendar_entity: 'calendar.gurbaaz',
  },
  {
    id: 'm2',
    name: 'Gurnaaz',
    avatar: '👧',
    color: '#ec4899',
    role: 'child',
    calendar_entity: 'calendar.gurnaaz',
  },
];

const OTHER_EVENT: CalendarEvent = {
  id: 'evt-other-1',
  title: 'Community Event',
  start: '2999-12-14T10:00:00',
  end: '2999-12-14T11:00:00',
  allDay: false,
  calendarId: 'calendar.community',
  calendarName: 'Community',
  color: '#8b5cf6',
};

function makeContext(overrides: Partial<DashboardCardContext> = {}): DashboardCardContext {
  return {
    now: new Date('2026-12-14T12:00:00'),
    timeFormat: '12h',
    events: [OTHER_EVENT],
    weather: null,
    members: MEMBERS,
    selectedMemberFilter: null,
    toggleMemberFilter: vi.fn(),
    byMember: new Map<string, CalendarEvent[]>([
      ['m1', []],
      ['m2', []],
    ]),
    other: [OTHER_EVENT],
    selectedDate: new Date('2026-12-14T00:00:00'),
    isViewingToday: true,
    goToPreviousDay: vi.fn(),
    goToNextDay: vi.fn(),
    goToToday: vi.fn(),
    todayEvents: [OTHER_EVENT],
    weekEvents: [],
    todaysMenu: { date: '2026-12-14', meals: [] },
    todoItems: [],
    taskmateUsers: [],
    filteredChores: [],
    completedChoreIds: new Set<string>(),
    onToggleChore: vi.fn(),
    guestActive: false,
    kidDisplay: false,
    homeSensorsEnabled: false,
    homeSensors: [],
    ...overrides,
  };
}

describe('FamilyCalendarCard', () => {
  it('exposes --member-accent on member columns and renders quiet empty captions', () => {
    const { container } = render(
      <FamilyCalendarCard config={{}} context={makeContext()} />,
    );

    const cols = container.querySelectorAll<HTMLElement>('.dash-member-col:not(.dash-member-col--other)');
    expect(cols).toHaveLength(2);
    expect(cols[0].style.getPropertyValue('--member-accent')).toBe('#3b82f6');
    expect(cols[1].style.getPropertyValue('--member-accent')).toBe('#ec4899');
    expect(screen.getAllByText('Nothing scheduled today')).toHaveLength(2);
  });

  it('renders the Other calendar row with dark-glass accent metadata on its event cards', () => {
    const { container } = render(
      <FamilyCalendarCard config={{}} context={makeContext()} />,
    );

    const otherCol = container.querySelector('.dash-member-col--other') as HTMLElement;
    expect(otherCol).toBeInTheDocument();
    expect(screen.getByText('Other')).toBeInTheDocument();
    expect(screen.getByText('Community Event')).toBeInTheDocument();
    const card = otherCol.querySelector('.event-card') as HTMLElement;
    expect(card.style.getPropertyValue('--event-accent')).toBe('#8b5cf6');
  });

  it('renders Resident Glass monogram badges (B, N, F) and marks default-blue Family column', () => {
    const familyMember: FamilyMember = {
      id: 'm3',
      name: 'Family',
      avatar: '🧑',
      color: '#3b82f6',
      role: 'parent',
      calendar_entity: 'calendar.family_hub',
    };
    const { container } = render(
      <FamilyCalendarCard
        config={{}}
        context={makeContext({
          members: [...MEMBERS, familyMember],
          byMember: new Map<string, CalendarEvent[]>([
            ['m1', []],
            ['m2', []],
            ['m3', []],
          ]),
          other: [],
        })}
      />,
    );

    const monograms = Array.from(container.querySelectorAll('.dash-member-avatar-monogram'))
      .map((el) => el.textContent);
    expect(monograms).toEqual(['B', 'N', 'F']);
    expect(container.querySelector('.dash-member-col--family-default')).toBeInTheDocument();
    expect(container.querySelector('.dash-member-col--other')).toBeNull();
  });

  it('strips redundant child prefixes, suffixes, and BAAZ/NAAZ eyebrows inside each member column', () => {
    const familyMember: FamilyMember = {
      id: 'm3',
      name: 'Family',
      avatar: '🧑',
      color: '#3b82f6',
      role: 'parent',
      calendar_entity: 'calendar.family_hub',
    };
    const baazEvent: CalendarEvent = {
      id: 'evt-baaz-1',
      title: 'Baazi - Dress-up: Jingle Bell Rock',
      start: '2999-12-15',
      end: '2999-12-16',
      allDay: true,
      calendarId: 'calendar.baaz',
      calendarName: 'BAAZ',
      color: '#3b82f6',
    };
    const naazEvent1: CalendarEvent = {
      id: 'evt-naaz-1',
      title: 'Naaz - Holiday Spirit Week',
      start: '2999-12-15',
      end: '2999-12-16',
      allDay: true,
      calendarId: 'calendar.naaz',
      calendarName: 'NAAZ',
      color: '#ec4899',
    };
    const naazEvent2: CalendarEvent = {
      id: 'evt-naaz-2',
      title: 'Buttered Noodles (Gurnaaz)',
      start: '2999-12-15',
      end: '2999-12-16',
      allDay: true,
      calendarId: 'calendar.naaz',
      calendarName: 'NAAZ',
      color: '#ec4899',
    };
    const familyEvent: CalendarEvent = {
      id: 'evt-fam-1',
      title: 'SJ Campus - PS/PK Progress Reports Home',
      start: '2999-12-15',
      end: '2999-12-16',
      allDay: true,
      calendarId: 'calendar.family_hub',
      calendarName: 'FAMILY HUB',
      color: '#f59e0b',
    };

    const { container } = render(
      <FamilyCalendarCard
        config={{}}
        context={makeContext({
          members: [...MEMBERS, familyMember],
          byMember: new Map<string, CalendarEvent[]>([
            ['m1', [baazEvent]],
            ['m2', [naazEvent1, naazEvent2]],
            ['m3', [familyEvent]],
          ]),
          other: [],
        })}
      />,
    );

    expect(screen.getByText('Dress-up: Jingle Bell Rock')).toBeInTheDocument();
    expect(screen.getByText('Holiday Spirit Week')).toBeInTheDocument();
    expect(screen.getByText('Buttered Noodles')).toBeInTheDocument();
    expect(screen.getByText('SJ Campus - PS/PK Progress Reports Home')).toBeInTheDocument();

    const eyebrows = Array.from(container.querySelectorAll('.event-card-calendar')).map((el) => el.textContent);
    expect(eyebrows).toEqual(['FAMILY HUB']);
  });
});
