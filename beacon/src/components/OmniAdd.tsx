import { useState, useRef, useEffect, useCallback } from 'react';
import { CalendarPlus, ShoppingCart, CheckSquare, Timer } from 'lucide-react';
import { hapticTap } from '../hooks/useHaptics';
import { useTranslation } from '../i18n';

export type OmniAddPlacement = 'floating' | 'header';

interface OmniAddProps {
  onAddEvent: () => void;
  /** Guests cannot create events. The event action is hidden when this is false. */
  allowAddEvent?: boolean;
  onAddGroceryItem: () => void;
  onAddChore: () => void;
  onNavigateTimer: () => void;
  sidebarPosition?: 'left' | 'right' | 'bottom';
  /** Floating bottom-right FAB (default) or inline top-bar button with downward popover. */
  placement?: OmniAddPlacement;
  /** Optional extra class name (e.g. `omni-add--mobile-only`). */
  className?: string;
}

interface ActionDef {
  id: string;
  label: string;
  icon: React.ReactNode;
  handler: () => void;
}

export function OmniAdd({
  onAddEvent,
  allowAddEvent = true,
  onAddGroceryItem,
  onAddChore,
  onNavigateTimer,
  sidebarPosition = 'left',
  placement = 'floating',
  className,
}: OmniAddProps) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const actions: ActionDef[] = [
    { id: 'timer', label: t('nav.timer'), icon: <Timer size={22} />, handler: onNavigateTimer },
    { id: 'chore', label: t('omniAdd.chore'), icon: <CheckSquare size={22} />, handler: onAddChore },
    { id: 'grocery', label: t('omniAdd.grocery'), icon: <ShoppingCart size={22} />, handler: onAddGroceryItem },
    { id: 'event', label: t('omniAdd.event'), icon: <CalendarPlus size={22} />, handler: onAddEvent },
  ].filter((action) => allowAddEvent || action.id !== 'event');

  // Header dropdown reads top-to-bottom (Event first); floating FAB fans upward (Event closest to thumb).
  const orderedActions = placement === 'header' ? [...actions].reverse() : actions;

  const toggle = useCallback(() => {
    hapticTap();
    setExpanded(prev => !prev);
  }, []);

  const handleAction = useCallback((action: ActionDef) => {
    setExpanded(false);
    action.handler();
  }, []);

  // Close on outside click
  useEffect(() => {
    if (!expanded) return;

    const handleClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setExpanded(false);
      }
    };

    // Use a short delay so the opening click doesn't immediately close
    const timer = setTimeout(() => {
      document.addEventListener('mousedown', handleClick);
    }, 10);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', handleClick);
    };
  }, [expanded]);

  // Close on Escape
  useEffect(() => {
    if (!expanded) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [expanded]);

  const rootClasses = [
    'omni-add',
    placement === 'header' ? 'omni-add--header' : `omni-add--sidebar-${sidebarPosition}`,
    expanded ? 'omni-add--expanded' : '',
    className ?? '',
  ].filter(Boolean).join(' ');

  const fabButton = (
    <button
      type="button"
      className="omni-add-fab"
      onClick={toggle}
      aria-label={expanded ? t('omniAdd.closeQuickAdd') : t('omniAdd.quickAdd')}
      aria-expanded={expanded}
      aria-haspopup={placement === 'header' ? 'menu' : undefined}
    >
      <span className={`omni-add-fab-icon ${expanded ? 'omni-add-fab-icon--open' : ''}`}>+</span>
    </button>
  );

  const actionMenu = (
    <div
      className="omni-add-actions"
      aria-hidden={!expanded}
      role={placement === 'header' ? 'menu' : undefined}
    >
      {orderedActions.map((action, i) => (
        <button
          key={action.id}
          type="button"
          className="omni-add-action"
          role={placement === 'header' ? 'menuitem' : undefined}
          style={{ '--omni-delay': `${i * 50}ms` } as React.CSSProperties}
          onClick={() => handleAction(action)}
          tabIndex={expanded ? 0 : -1}
          aria-label={action.label}
        >
          <span className="omni-add-action-icon">{action.icon}</span>
          <span className="omni-add-action-label">{action.label}</span>
        </button>
      ))}
    </div>
  );

  return (
    <div
      ref={containerRef}
      className={rootClasses}
    >
      {/* Backdrop blur overlay (floating mode only — header mode uses a compact popover) */}
      {expanded && placement === 'floating' && (
        <div className="omni-add-backdrop" onClick={() => setExpanded(false)} />
      )}

      {placement === 'header' ? (
        <>
          {fabButton}
          {actionMenu}
        </>
      ) : (
        <>
          {actionMenu}
          {fabButton}
        </>
      )}
    </div>
  );
}
