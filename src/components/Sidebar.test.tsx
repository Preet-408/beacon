import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { Sidebar } from './Sidebar';

function renderSidebar(hiddenTabs: string[] = [], showSettings = true) {
  const onChangeView = vi.fn();
  const { container } = render(
    <Sidebar
      activeView="dashboard"
      onChangeView={onChangeView}
      hiddenTabs={hiddenTabs}
      showSettings={showSettings}
    />,
  );
  const desktop = container.querySelector('.sidebar--desktop') as HTMLElement;
  const mobile = container.querySelector('.mobile-tab-bar') as HTMLElement;
  return { onChangeView, desktop, mobile };
}

function mobileTabLabels(mobile: HTMLElement): string[] {
  return Array.from(mobile.querySelectorAll('.mobile-tab-label')).map((el) => el.textContent ?? '');
}

describe('Sidebar hidden tabs', () => {
  it('shows every tab when nothing is hidden and unifies phone labels with the pill bar', () => {
    const { desktop, mobile } = renderSidebar();
    expect(within(desktop).getByRole('button', { name: 'Music' })).toBeInTheDocument();
    expect(within(desktop).getByRole('button', { name: 'Photos' })).toBeInTheDocument();
    expect(mobileTabLabels(mobile)).toEqual(['Today', 'Calendar', 'Tasks', 'Meals', 'More']);
  });

  it('leaves hidden tabs out of the sidebar and keeps Settings', () => {
    const { desktop } = renderSidebar(['music', 'photos']);
    expect(within(desktop).queryByRole('button', { name: 'Music' })).toBeNull();
    expect(within(desktop).queryByRole('button', { name: 'Photos' })).toBeNull();
    expect(within(desktop).getByRole('button', { name: 'Settings' })).toBeInTheDocument();
  });

  it('gives a hidden tab\'s bottom-bar slot to the next tab and leaves hidden tabs out of More', () => {
    const { mobile } = renderSidebar(['meals', 'music']);
    expect(mobileTabLabels(mobile)).toEqual(['Today', 'Calendar', 'Tasks', 'Chores', 'More']);

    fireEvent.click(within(mobile).getByRole('button', { name: 'More' }));
    const menu = mobile.querySelector('.mobile-more-menu') as HTMLElement;
    expect(within(menu).queryByText('Music')).toBeNull();
    expect(within(menu).queryByText('Meals')).toBeNull();
    expect(within(menu).getByText('Shopping')).toBeInTheDocument();
    expect(within(menu).getByText('Settings')).toBeInTheDocument();
  });

  it('highlights More on mobile when an overflow view is active', () => {
    const { container } = render(
      <Sidebar
        activeView="grocery"
        onChangeView={vi.fn()}
      />,
    );
    const mobile = container.querySelector('.mobile-tab-bar') as HTMLElement;
    expect(within(mobile).getByRole('button', { name: 'More' })).toHaveClass('mobile-tab--active');
  });

  it('drops the More button when it would be empty', () => {
    const { mobile } = renderSidebar(
      ['chores', 'grocery', 'leaderboard', 'rewards', 'music', 'photos', 'timer', 'weather'],
      false,
    );
    expect(mobileTabLabels(mobile)).toEqual(['Today', 'Calendar', 'Tasks', 'Meals']);
  });
});

describe('Sidebar compact top pill-bar mode', () => {
  it('renders Today, Calendar, Tasks, Meals, Shopping pills and tucks secondary views into More', () => {
    const onChangeView = vi.fn();
    const { container } = render(
      <Sidebar
        activeView="dashboard"
        onChangeView={onChangeView}
        navStyle="pill-bar"
      />,
    );
    const desktop = container.querySelector('.sidebar--pill-bar') as HTMLElement;
    expect(desktop).toBeInTheDocument();

    const pillLabels = Array.from(desktop.querySelectorAll('.sidebar-pill:not(.sidebar-pill--more)'))
      .map((el) => el.textContent);
    expect(pillLabels).toEqual(['Today', 'Calendar', 'Tasks', 'Meals', 'Shopping']);
    expect(within(desktop).queryByRole('menuitem', { name: 'Chores' })).toBeNull();

    fireEvent.click(within(desktop).getByRole('button', { name: 'More' }));
    const choresItem = within(desktop).getByRole('menuitem', { name: 'Chores' });
    expect(choresItem).toBeInTheDocument();
    const musicItem = within(desktop).getByRole('menuitem', { name: 'Music' });
    fireEvent.click(musicItem);
    expect(onChangeView).toHaveBeenCalledWith('music');
  });

  it('respects hiddenTabs in pill-bar mode and renders headerAction beside Settings', () => {
    const onChangeView = vi.fn();
    const { container } = render(
      <Sidebar
        activeView="calendar"
        onChangeView={onChangeView}
        navStyle="pill-bar"
        hiddenTabs={['meals', 'music']}
        headerAction={<button type="button">Quick add</button>}
      />,
    );
    const desktop = container.querySelector('.sidebar--pill-bar') as HTMLElement;
    const pillLabels = Array.from(desktop.querySelectorAll('.sidebar-pill:not(.sidebar-pill--more)'))
      .map((el) => el.textContent);
    expect(pillLabels).toEqual(['Today', 'Calendar', 'Tasks', 'Shopping']);
    expect(within(desktop).getByRole('button', { name: 'Quick add' })).toBeInTheDocument();
    expect(within(desktop).getByRole('button', { name: 'Settings' })).toBeInTheDocument();

    fireEvent.click(within(desktop).getByRole('button', { name: 'More' }));
    expect(within(desktop).queryByRole('menuitem', { name: 'Music' })).toBeNull();
  });
});
