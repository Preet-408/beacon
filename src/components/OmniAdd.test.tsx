import type { ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { OmniAdd } from './OmniAdd';

function renderOmniAdd(props: Partial<ComponentProps<typeof OmniAdd>> = {}) {
  const onAddEvent = vi.fn();
  const onAddGroceryItem = vi.fn();
  const onAddChore = vi.fn();
  const onNavigateTimer = vi.fn();
  const view = render(
    <OmniAdd
      onAddEvent={onAddEvent}
      onAddGroceryItem={onAddGroceryItem}
      onAddChore={onAddChore}
      onNavigateTimer={onNavigateTimer}
      {...props}
    />,
  );
  return { ...view, onAddEvent, onAddGroceryItem, onAddChore, onNavigateTimer };
}

describe('OmniAdd', () => {
  it('renders a floating FAB by default and toggles quick-add actions', () => {
    const { container, onAddEvent } = renderOmniAdd();
    const root = container.querySelector('.omni-add') as HTMLElement;
    expect(root).toHaveClass('omni-add--sidebar-left');
    expect(root).not.toHaveClass('omni-add--header');

    const trigger = screen.getByRole('button', { name: 'Quick add' });
    fireEvent.click(trigger);
    expect(root).toHaveClass('omni-add--expanded');

    fireEvent.click(screen.getByRole('button', { name: 'Event' }));
    expect(onAddEvent).toHaveBeenCalledTimes(1);
    expect(root).not.toHaveClass('omni-add--expanded');
  });

  it('docks cleanly into the top header when placement is header, opening a downward menu', () => {
    const { container, onAddGroceryItem } = renderOmniAdd({ placement: 'header' });
    const root = container.querySelector('.omni-add') as HTMLElement;
    expect(root).toHaveClass('omni-add--header');

    const trigger = screen.getByRole('button', { name: 'Quick add' });
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
    fireEvent.click(trigger);

    const menu = screen.getByRole('menu');
    const labels = within(menu)
      .getAllByRole('menuitem')
      .map((item) => item.getAttribute('aria-label'));
    expect(labels).toEqual(['Event', 'Grocery', 'Chore', 'Timer']);

    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Grocery' }));
    expect(onAddGroceryItem).toHaveBeenCalledTimes(1);
    expect(root).not.toHaveClass('omni-add--expanded');
  });

  it('closes on Escape and hides Event when allowAddEvent is false', () => {
    const { container } = renderOmniAdd({ placement: 'header', allowAddEvent: false });
    const root = container.querySelector('.omni-add') as HTMLElement;

    fireEvent.click(screen.getByRole('button', { name: 'Quick add' }));
    expect(root).toHaveClass('omni-add--expanded');
    expect(screen.queryByRole('menuitem', { name: 'Event' })).toBeNull();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(root).not.toHaveClass('omni-add--expanded');
  });
});
