import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { DashboardCardContext } from '../../types/dashboard-cards';
import type { Chore } from '../../types/family';
import { TasksCard } from './TasksCard';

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
});
