import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { DashboardCard, DashboardCardContext } from '../../types/dashboard-cards';
import type { FamilyMember } from '../../types/family';
import { DashboardGridStack, orderSidebarCards } from './DashboardGridStack';

const MEMBERS: FamilyMember[] = [
  {
    id: 'm1',
    name: 'Gurbaaz',
    avatar: '🧑',
    color: '#3b82f6',
    role: 'child',
    calendar_entity: 'calendar.baaz',
  },
  {
    id: 'm2',
    name: 'Gurnaaz',
    avatar: '👧',
    color: '#ec4899',
    role: 'child',
    calendar_entity: 'calendar.naaz',
  },
];

function makeContext(overrides: Partial<DashboardCardContext> = {}): DashboardCardContext {
  return {
    now: new Date('2026-12-15T04:46:00'),
    timeFormat: '12h',
    events: [],
    weather: { temperature: 45, temperatureUnit: '°F', condition: 'clear-night', humidity: 60, forecast: [] },
    members: MEMBERS,
    selectedMemberFilter: null,
    toggleMemberFilter: vi.fn(),
    byMember: new Map([
      ['m1', []],
      ['m2', []],
    ]),
    other: [],
    selectedDate: new Date('2026-12-15T00:00:00'),
    isViewingToday: true,
    goToPreviousDay: vi.fn(),
    goToNextDay: vi.fn(),
    goToToday: vi.fn(),
    todayEvents: [],
    weekEvents: [],
    todaysMenu: { date: '2026-12-15', meals: [] },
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

function mockMatchMedia(matches: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe('DashboardGridStack view-mode stacks', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders topbar cards in a natural-height stack in view mode so wrapped weather pills never clip', () => {
    mockMatchMedia(true);
    const topbarCards: DashboardCard[] = [
      { id: 'clock-weather', type: 'clock-weather', size: 'lg', layout: { x: 0, y: 0, w: 24, h: 2 }, config: {} },
    ];
    const { container } = render(
      <DashboardGridStack
        region="topbar"
        cards={topbarCards}
        context={makeContext()}
        editMode={false}
        onChange={vi.fn()}
      />,
    );

    expect(container.querySelector('.dash-topbar-stack')).toBeInTheDocument();
    expect(container.querySelector('.grid-stack')).toBeNull();
    expect(screen.getByText('45°')).toBeInTheDocument();
    expect(screen.getByText('Clear night')).toBeInTheDocument();
  });

  it('renders main family calendar cards in a natural-height stack on phone viewports', () => {
    mockMatchMedia(true);
    const mainCards: DashboardCard[] = [
      { id: 'family-calendar', type: 'family-calendar', size: 'lg', layout: { x: 0, y: 0, w: 24, h: 16 }, config: {} },
    ];
    const { container } = render(
      <DashboardGridStack
        region="main"
        cards={mainCards}
        context={makeContext()}
        editMode={false}
        onChange={vi.fn()}
      />,
    );

    expect(container.querySelector('.dash-main-stack')).toBeInTheDocument();
    expect(container.querySelector('.grid-stack')).toBeNull();
    expect(screen.getByText('Gurbaaz')).toBeInTheDocument();
    expect(screen.getByText('Gurnaaz')).toBeInTheDocument();
  });

  it('renders main cards in a natural-height stack when stackFlow is true (compact layout)', () => {
    mockMatchMedia(false);
    const mainCards: DashboardCard[] = [
      { id: 'family-calendar', type: 'family-calendar', size: 'lg', layout: { x: 0, y: 0, w: 24, h: 16 }, config: {} },
    ];
    const { container } = render(
      <DashboardGridStack
        region="main"
        cards={mainCards}
        context={makeContext()}
        editMode={false}
        onChange={vi.fn()}
        stackFlow={true}
      />,
    );

    expect(container.querySelector('.dash-main-stack')).toBeInTheDocument();
    expect(container.querySelector('.grid-stack')).toBeNull();
  });

  it('orders region cards by saved GridStack y then x', () => {
    const cards: DashboardCard[] = [
      { id: 'c', type: 'tasks', size: 'sm', config: {} },
      { id: 'b', type: 'menu', size: 'sm', layout: { x: 0, y: 4, w: 12, h: 4 }, config: {} },
      { id: 'a', type: 'clock-weather', size: 'lg', layout: { x: 0, y: 0, w: 24, h: 2 }, config: {} },
    ];
    expect(orderSidebarCards(cards).map((c) => c.id)).toEqual(['a', 'b', 'c']);
  });
});
