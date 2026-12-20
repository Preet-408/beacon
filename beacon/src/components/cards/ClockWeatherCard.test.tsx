import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { DashboardCardContext } from '../../types/dashboard-cards';
import { OmniAdd } from '../OmniAdd';
import { ClockWeatherCard } from './ClockWeatherCard';

function makeContext(overrides: Partial<DashboardCardContext> = {}): DashboardCardContext {
  return {
    now: new Date('2026-12-15T20:13:00'),
    timeFormat: '12h',
    events: [],
    weather: { temperature: 48, temperatureUnit: '°F', condition: 'clear-night', humidity: 60, forecast: [] },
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

describe('ClockWeatherCard', () => {
  it('docks the mobile quick-add control into the top header beside the weather pill', () => {
    const onAddEvent = vi.fn();
    const { container } = render(
      <ClockWeatherCard
        config={{}}
        context={makeContext({
          mobileHeaderAction: (
            <OmniAdd
              placement="header"
              className="omni-add--mobile-only"
              onAddEvent={onAddEvent}
              onAddGroceryItem={vi.fn()}
              onAddChore={vi.fn()}
              onNavigateTimer={vi.fn()}
            />
          ),
        })}
      />,
    );

    const rightSlot = container.querySelector('.dash-topbar-right') as HTMLElement;
    expect(rightSlot).toBeInTheDocument();
    expect(rightSlot.querySelector('.dash-topbar-weather')).toBeInTheDocument();
    expect(rightSlot.querySelector('.omni-add--header.omni-add--mobile-only')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Quick add' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Event' }));
    expect(onAddEvent).toHaveBeenCalledTimes(1);
  });

  it('still renders the mobile header action when weather is unavailable', () => {
    const { container } = render(
      <ClockWeatherCard
        config={{}}
        context={makeContext({
          weather: null,
          mobileHeaderAction: <button type="button">Quick add</button>,
        })}
      />,
    );

    const rightSlot = container.querySelector('.dash-topbar-right') as HTMLElement;
    expect(rightSlot).toBeInTheDocument();
    expect(rightSlot.querySelector('.dash-topbar-weather')).toBeNull();
    expect(screen.getByRole('button', { name: 'Quick add' })).toBeInTheDocument();
  });
});

it('uses the actual solar horizon for partly cloudy weather rather than assuming daylight', () => {
  const context = makeContext({ weather: { temperature: 42, temperatureUnit: '°F', condition: 'partlycloudy', daylight: false, forecast: [] } });
  const { container, rerender } = render(<ClockWeatherCard config={{}} context={context} />);
  expect(container.querySelector('.dash-topbar-weather-icon')).toHaveTextContent('🌙');
  rerender(<ClockWeatherCard config={{}} context={{...context, weather: {...context.weather!, daylight: true}}} />);
  expect(container.querySelector('.dash-topbar-weather-icon')).toHaveTextContent('⛅');
  rerender(<ClockWeatherCard config={{}} context={{...context, weather: {...context.weather!, daylight: undefined}}} />);
  expect(container.querySelector('.dash-topbar-weather-icon')).toHaveTextContent('⛅');
});
