import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { DashboardCardContext } from '../../types/dashboard-cards';
import type { Chore, FamilyMember } from '../../types/family';
import { GURBAAZ_COLOR, GURNAAZ_COLOR } from '../../utils/calendar-colors';
import { DASHBOARD_MAX_VISIBLE_CHORES, TasksCard } from './TasksCard';

const MEMBERS: FamilyMember[] = [
  { id: 'm1', name: 'Gurbaaz', avatar: '🧑', color: GURBAAZ_COLOR, role: 'child' },
  { id: 'm2', name: 'Gurnaaz', avatar: '👧', color: GURNAAZ_COLOR, role: 'child' },
];

const CHORES: Chore[] = [
  {
    id: 'chore-1',
    name: 'Make bed',
    icon: '🛏️',
    assigned_to: ['m1'],
    frequency: 'daily',
    value_cents: 100,
  },
];

function makeContext(overrides: Partial<DashboardCardContext> = {}): DashboardCardContext {
  return {
    now: new Date('2026-12-15T20:13:00'),
    timeFormat: '12h',
    events: [],
    weather: null,
    members: [],
    selectedMemberFilter: null,
    toggleMemberFilter: vi.fn(),
    byMember: new Map(),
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

describe('TasksCard', () => {
  it('prefers Beacon family chores over non-TaskMate todo items', () => {
    render(
      <TasksCard
        config={{}}
        context={makeContext({
          filteredChores: CHORES,
          todoItems: [
            { uid: 't1', summary: 'Unload dishwasher', status: 'needs_action', listId: 'todo.family_chores' },
          ],
        })}
      />,
    );

    expect(screen.getByText('Make bed')).toBeInTheDocument();
    expect(screen.queryByText('Unload dishwasher')).not.toBeInTheDocument();
  });

  it('shows the quiet empty chore state when no chores or chore todos exist', () => {
    render(<TasksCard config={{}} context={makeContext()} />);
    expect(screen.getByText('No tasks for today — enjoy the free time')).toBeInTheDocument();
  });

  it('renders TaskMate grouped chores when TaskMate users are present', () => {
    render(
      <TasksCard
        config={{}}
        context={makeContext({
          filteredChores: CHORES,
          taskmateUsers: [{ childId: 'c1', name: 'Gurbaaz', todoListId: 'todo.gurbaaz' }],
          todoItems: [
            { uid: 'tm1', summary: 'Practice reading', status: 'needs_action', listId: 'todo.gurbaaz', userId: 'c1' },
          ],
        })}
      />,
    );

    expect(screen.getByText('Gurbaaz')).toBeInTheDocument();
    expect(screen.getByText('Practice reading')).toBeInTheDocument();
  });

  it('falls back to explicit chore/task todo items when Beacon chores are empty', () => {
    render(
      <TasksCard
        config={{}}
        context={makeContext({
          todoItems: [
            { uid: 't1', summary: 'Take out trash', status: 'needs_action', listId: 'todo.family_chores' },
          ],
        })}
      />,
    );

    expect(screen.getByText('Take out trash')).toBeInTheDocument();
  });

  it('caps dashboard chore lists to 6 visible rows with an expand toggle and renders kid monograms', () => {
    const manyChores: Chore[] = Array.from({ length: 8 }, (_, idx) => ({
      id: `c-${idx + 1}`,
      name: `Daily chore ${idx + 1}`,
      icon: '🧹',
      assigned_to: [idx % 2 === 0 ? 'm1' : 'm2'],
      frequency: 'daily',
      value_cents: 100,
    }));

    const { container } = render(
      <TasksCard
        config={{}}
        context={makeContext({
          members: MEMBERS,
          filteredChores: manyChores,
        })}
      />,
    );

    expect(DASHBOARD_MAX_VISIBLE_CHORES).toBe(6);
    expect(container.querySelectorAll('.task-checklist-item')).toHaveLength(6);
    expect(Array.from(container.querySelectorAll('.task-checklist-avatar-monogram')).map((el) => el.textContent))
      .toEqual(['B', 'N', 'B', 'N', 'B', 'N']);

    fireEvent.click(screen.getByRole('button', { name: '+2 more' }));
    expect(container.querySelectorAll('.task-checklist-item')).toHaveLength(8);
    expect(screen.getByText('Daily chore 8')).toBeInTheDocument();
  });
});

it('shows explicitly labeled weekend chores only on Saturday and Sunday, regardless of the browsed date', () => {
  const weekend: Chore = { ...CHORES[0], id: 'weekend', name: 'Weekend · Put away folded laundry', frequency: 'weekly' };
  const ordinary: Chore = { ...CHORES[0], id: 'ordinary', name: 'Weekend plans' };
  const context = makeContext({ now: new Date(2026, 11, 16, 12), filteredChores: [...CHORES, weekend, ordinary], selectedDate: new Date(2026, 11, 19) });
  const { rerender } = render(<TasksCard config={{}} context={context} />);
  expect(screen.queryByText(weekend.name)).not.toBeInTheDocument();
  expect(screen.getByText(ordinary.name)).toBeInTheDocument();
  rerender(<TasksCard config={{}} context={{...context, now: new Date(2026, 11, 19, 12)}} />);
  expect(screen.getByText(weekend.name)).toBeInTheDocument();
  rerender(<TasksCard config={{}} context={{...context, now: new Date(2026, 11, 20, 12)}} />);
  expect(screen.getByText(weekend.name)).toBeInTheDocument();
});
