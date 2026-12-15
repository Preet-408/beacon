import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { DashboardView } from './DashboardView';

vi.mock('../hooks/useMealPlans', () => ({
  useMealPlans: () => ({
    todaysMenu: { date: '2026-12-14', meals: [] },
    recipes: [],
    upsertMeal: vi.fn(async () => {}),
    deleteMeal: vi.fn(async () => {}),
    saveRecipe: vi.fn(async () => ({ id: 'r1', name: 'Pasta', ingredients: [] })),
  }),
}));

vi.mock('../hooks/useMealieMeals', () => ({
  useMealieMeals: () => ({
    entries: [],
    status: null,
    unavailable: false,
    configured: false,
  }),
}));

vi.mock('../hooks/useDashboardLayout', () => ({
  useDashboardLayout: () => ({
    layout: { topbar: [], main: [], sidebar: [] },
    customized: false,
    updateLayout: vi.fn(),
    resetToPreset: vi.fn(),
    views: [{ id: 'default-view', name: 'Dashboard', regions: { topbar: [], main: [], sidebar: [] } }],
    activeViewId: 'default-view',
    setActiveViewId: vi.fn(),
    addView: vi.fn(),
    renameView: vi.fn(),
    removeView: vi.fn(),
  }),
}));

vi.mock('./cards/DashboardGridStack', () => ({
  DashboardGridStack: ({ region, editMode }: { region: string; editMode: boolean }) => (
    <div data-testid={`grid-${region}`} data-editing={String(editMode)} />
  ),
}));

function baseProps() {
  return {
    events: [],
    weather: null,
    chores: [],
    completedChoreIds: new Set<string>(),
    onToggleChore: vi.fn(),
    advancedDashboard: true,
    timeFormat: '12h' as const,
    selectedDate: new Date('2026-12-14T12:00:00'),
    onSelectedDateChange: vi.fn(),
  };
}

describe('DashboardView kiosk chrome', () => {
  it('hides the floating Edit Dashboard button when showEditToggle is false', () => {
    render(
      <DashboardView
        {...baseProps()}
        showEditToggle={false}
        canEditDashboard={true}
      />,
    );
    expect(screen.queryByRole('button', { name: /Edit Dashboard/i })).not.toBeInTheDocument();
  });

  it('shows Done when launched into edit mode from Settings and hides the button again once Done is clicked', () => {
    const onEditModeChange = vi.fn();
    render(
      <DashboardView
        {...baseProps()}
        showEditToggle={false}
        canEditDashboard={true}
        initialEditMode={true}
        onEditModeChange={onEditModeChange}
      />,
    );
    const doneBtn = screen.getByRole('button', { name: 'Done' });
    expect(screen.getByTestId('grid-main')).toHaveAttribute('data-editing', 'true');

    fireEvent.click(doneBtn);
    expect(onEditModeChange).toHaveBeenCalledWith(false);
    expect(screen.queryByRole('button', { name: 'Done' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Edit Dashboard/i })).not.toBeInTheDocument();
    expect(screen.getByTestId('grid-main')).toHaveAttribute('data-editing', 'false');
  });

  it('exits edit mode automatically when kiosk locks or guest mode disables editing', () => {
    const onEditModeChange = vi.fn();
    const { rerender } = render(
      <DashboardView
        {...baseProps()}
        showEditToggle={true}
        canEditDashboard={true}
        initialEditMode={true}
        onEditModeChange={onEditModeChange}
      />,
    );
    expect(screen.getByRole('button', { name: 'Done' })).toBeInTheDocument();

    rerender(
      <DashboardView
        {...baseProps()}
        showEditToggle={false}
        canEditDashboard={false}
        initialEditMode={false}
        onEditModeChange={onEditModeChange}
      />,
    );
    expect(onEditModeChange).toHaveBeenCalledWith(false);
    expect(screen.queryByRole('button', { name: 'Done' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Edit Dashboard/i })).not.toBeInTheDocument();
    expect(screen.getByTestId('grid-main')).toHaveAttribute('data-editing', 'false');
  });

  it('shows the Edit Dashboard button when opted in via Settings and editing is allowed', () => {
    render(
      <DashboardView
        {...baseProps()}
        showEditToggle={true}
        canEditDashboard={true}
      />,
    );
    const editBtn = screen.getByRole('button', { name: /Edit Dashboard/i });
    fireEvent.click(editBtn);
    expect(screen.getByRole('button', { name: 'Done' })).toBeInTheDocument();
  });
});
