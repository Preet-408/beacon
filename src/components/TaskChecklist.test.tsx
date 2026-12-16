import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { Chore, FamilyMember } from '../types/family';
import { GURBAAZ_COLOR, GURNAAZ_COLOR } from '../utils/calendar-colors';
import { TaskChecklist } from './TaskChecklist';

const MEMBERS: FamilyMember[] = [
  {
    id: 'm-baaz',
    name: 'Gurbaaz',
    avatar: '🧑',
    color: GURBAAZ_COLOR,
    role: 'child',
  },
  {
    id: 'm-naaz',
    name: 'Gurnaaz',
    avatar: '👧',
    color: GURNAAZ_COLOR,
    role: 'child',
  },
  {
    id: 'm-family',
    name: 'Family',
    avatar: '🏡',
    color: GURBAAZ_COLOR,
    role: 'parent',
  },
];

function makeChores(count: number): Chore[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `chore-${idx + 1}`,
    name: `Chore item ${idx + 1}`,
    icon: '🧹',
    assigned_to: [idx % 2 === 0 ? 'm-baaz' : 'm-naaz'],
    frequency: 'daily',
    value_cents: 100,
  }));
}

describe('TaskChecklist', () => {
  it('renders Resident Glass monogram badges (B, N, F) with accessible member names and --member-accent', () => {
    const chores: Chore[] = [
      { id: 'c1', name: 'Tidy up bedroom', icon: '🧹', assigned_to: ['m-baaz'], frequency: 'daily', value_cents: 100 },
      { id: 'c2', name: 'Brush teeth', icon: '🪥', assigned_to: ['m-naaz'], frequency: 'daily', value_cents: 100 },
      { id: 'c3', name: 'Set the table', icon: '🍽️', assigned_to: ['m-family'], frequency: 'daily', value_cents: 100 },
    ];
    const { container } = render(
      <TaskChecklist
        chores={chores}
        completedIds={new Set<string>()}
        onToggle={vi.fn()}
        members={MEMBERS}
      />,
    );

    const monograms = Array.from(container.querySelectorAll('.task-checklist-avatar-monogram'))
      .map((el) => el.textContent);
    expect(monograms).toEqual(['B', 'N', 'F']);

    const badges = Array.from(container.querySelectorAll<HTMLElement>('.task-checklist-assignee'));
    expect(badges).toHaveLength(3);
    expect(badges[0]).toHaveAttribute('title', 'Gurbaaz');
    expect(badges[0]).toHaveAttribute('aria-label', 'Gurbaaz');
    expect(badges[0].style.getPropertyValue('--member-accent')).toBe(GURBAAZ_COLOR);
    expect(badges[1]).toHaveAttribute('title', 'Gurnaaz');
    expect(badges[1]).toHaveAttribute('aria-label', 'Gurnaaz');
    expect(badges[1].style.getPropertyValue('--member-accent')).toBe(GURNAAZ_COLOR);
  });

  it('caps visible rows when maxVisible is set and expands/collapses on click', () => {
    const chores = makeChores(8);
    const { container } = render(
      <TaskChecklist
        chores={chores}
        completedIds={new Set<string>()}
        onToggle={vi.fn()}
        members={MEMBERS}
        maxVisible={6}
      />,
    );

    expect(container.querySelectorAll('.task-checklist-item')).toHaveLength(6);
    expect(screen.getByText('Chore item 6')).toBeInTheDocument();
    expect(screen.queryByText('Chore item 7')).not.toBeInTheDocument();

    const moreBtn = screen.getByRole('button', { name: '+2 more' });
    expect(moreBtn).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(moreBtn);
    expect(container.querySelectorAll('.task-checklist-item')).toHaveLength(8);
    expect(screen.getByText('Chore item 8')).toBeInTheDocument();

    const collapseBtn = screen.getByRole('button', { name: 'Collapse' });
    expect(collapseBtn).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(collapseBtn);
    expect(container.querySelectorAll('.task-checklist-item')).toHaveLength(6);
    expect(screen.queryByText('Chore item 8')).not.toBeInTheDocument();
  });

  it('omits the expand toggle when chores fit within maxVisible', () => {
    const chores = makeChores(6);
    const { container } = render(
      <TaskChecklist
        chores={chores}
        completedIds={new Set<string>()}
        onToggle={vi.fn()}
        members={MEMBERS}
        maxVisible={6}
      />,
    );

    expect(container.querySelectorAll('.task-checklist-item')).toHaveLength(6);
    expect(container.querySelector('.task-checklist-more')).toBeNull();
  });
});
