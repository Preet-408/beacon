import { useState, useEffect, useRef } from 'react';
import {
  LayoutDashboard,
  Calendar,
  ListChecks,
  ShoppingCart,
  ClipboardList,
  Trophy,
  Gift,
  Music,
  Image,
  Settings,
  Timer as TimerIcon,
  CloudSun,
  UtensilsCrossed,
  MoreHorizontal,
  ChevronDown,
  X,
} from 'lucide-react';
import beaconIcon from '../assets/beacon-app-icon.svg';
import { useTranslation, type TranslationKey } from '../i18n';
import { isTabHidden, splitMobileTabs, type HideableTab } from '../display/hidden-tabs';

export type SidebarView = HideableTab | 'settings';
export type DesktopNavStyle = 'rail' | 'pill-bar';

interface SidebarProps {
  activeView: SidebarView;
  onChangeView: (view: SidebarView) => void;
  position?: 'left' | 'right' | 'bottom';
  /** Desktop navigation presentation: classic icon rail or compact horizontal top pill bar. */
  navStyle?: DesktopNavStyle;
  /** Guest mode hides Settings. Family and reward edits live there. */
  showSettings?: boolean;
  /** Tabs switched off under Settings → Appearance. Settings itself always shows. */
  hiddenTabs?: readonly string[];
  /** Optional right-aligned header action rendered beside Settings in pill-bar mode (e.g. docked Quick Add). */
  headerAction?: React.ReactNode;
}

const ICON_SIZE = 24;
const STROKE_WIDTH = 1.5;

/** Core family tabs surfaced directly in the compact horizontal top pill bar. */
const PILL_BAR_PRIMARY_IDS: readonly HideableTab[] = [
  'dashboard',
  'calendar',
  'tasks',
  'meals',
  'grocery',
];

const NAV_LABEL_OVERRIDES: Partial<Record<HideableTab, TranslationKey>> = {
  dashboard: 'common.today',
  grocery: 'dashboard.shopping',
};

export interface NavItem {
  id: HideableTab;
  icon: React.ReactNode;
  labelKey: TranslationKey;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', icon: <LayoutDashboard size={ICON_SIZE} strokeWidth={STROKE_WIDTH} />, labelKey: 'nav.dashboard' },
  { id: 'calendar', icon: <Calendar size={ICON_SIZE} strokeWidth={STROKE_WIDTH} />, labelKey: 'nav.calendar' },
  { id: 'chores', icon: <ListChecks size={ICON_SIZE} strokeWidth={STROKE_WIDTH} />, labelKey: 'nav.chores' },
  { id: 'grocery', icon: <ShoppingCart size={ICON_SIZE} strokeWidth={STROKE_WIDTH} />, labelKey: 'nav.grocery' },
  { id: 'meals', icon: <UtensilsCrossed size={ICON_SIZE} strokeWidth={STROKE_WIDTH} />, labelKey: 'nav.meals' },
  { id: 'tasks', icon: <ClipboardList size={ICON_SIZE} strokeWidth={STROKE_WIDTH} />, labelKey: 'nav.tasks' },
  { id: 'leaderboard', icon: <Trophy size={ICON_SIZE} strokeWidth={STROKE_WIDTH} />, labelKey: 'nav.leaderboard' },
  { id: 'rewards', icon: <Gift size={ICON_SIZE} strokeWidth={STROKE_WIDTH} />, labelKey: 'nav.rewards' },
  { id: 'music', icon: <Music size={ICON_SIZE} strokeWidth={STROKE_WIDTH} />, labelKey: 'nav.music' },
  { id: 'photos', icon: <Image size={ICON_SIZE} strokeWidth={STROKE_WIDTH} />, labelKey: 'nav.photos' },
  { id: 'timer', icon: <TimerIcon size={ICON_SIZE} strokeWidth={STROKE_WIDTH} />, labelKey: 'nav.timer' },
  { id: 'weather', icon: <CloudSun size={ICON_SIZE} strokeWidth={STROKE_WIDTH} />, labelKey: 'nav.weather' },
];

export function Sidebar({
  activeView,
  onChangeView,
  position = 'left',
  navStyle = 'rail',
  showSettings = true,
  hiddenTabs = [],
  headerAction,
}: SidebarProps) {
  const { t } = useTranslation();
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [desktopMoreOpen, setDesktopMoreOpen] = useState(false);
  const desktopMoreRef = useRef<HTMLDivElement>(null);

  const navItems = NAV_ITEMS.filter((item) => !isTabHidden(hiddenTabs, item.id));
  const mobileSplit = splitMobileTabs(navItems.map((item) => item.id));
  const mobileTabItems = mobileSplit.bar
    .map((id) => navItems.find((item) => item.id === id))
    .filter((item): item is NavItem => item !== undefined);
  const mobileOverflowItems = navItems.filter((item) => mobileSplit.more.includes(item.id));
  const showMore = mobileOverflowItems.length > 0 || showSettings;
  const mobileOverflowActive = mobileOverflowItems.some((item) => item.id === activeView)
    || (showSettings && activeView === 'settings');

  const usePillBar = navStyle === 'pill-bar' && position !== 'bottom';
  const pillPrimaryItems = PILL_BAR_PRIMARY_IDS
    .map((id) => navItems.find((item) => item.id === id))
    .filter((item): item is NavItem => item !== undefined);
  const pillPrimarySet = new Set(pillPrimaryItems.map((item) => item.id));
  const pillOverflowItems = navItems.filter((item) => !pillPrimarySet.has(item.id));
  const pillOverflowActive = pillOverflowItems.some((item) => item.id === activeView);

  useEffect(() => {
    if (!desktopMoreOpen) return undefined;
    const handlePointerDown = (event: MouseEvent) => {
      if (desktopMoreRef.current && !desktopMoreRef.current.contains(event.target as Node)) {
        setDesktopMoreOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDesktopMoreOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [desktopMoreOpen]);

  const handleDesktopNav = (view: SidebarView) => {
    onChangeView(view);
    setDesktopMoreOpen(false);
  };

  const handleMobileNav = (view: SidebarView) => {
    onChangeView(view);
    setMobileMoreOpen(false);
  };

  return (
    <>
      {/* Desktop navigation: Resident Glass horizontal pill bar or classic vertical rail */}
      {usePillBar ? (
        <nav
          className="sidebar sidebar--desktop sidebar--pill-bar"
          aria-label={t('nav.mainNavigation')}
        >
          <div className="sidebar-pill-track">
            {pillPrimaryItems.map((item) => {
              const label = t(NAV_LABEL_OVERRIDES[item.id] ?? item.labelKey);
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`sidebar-pill ${isActive ? 'sidebar-pill--active' : ''}`}
                  onClick={() => handleDesktopNav(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                >
                  {label}
                </button>
              );
            })}
            {pillOverflowItems.length > 0 && (
              <div className="sidebar-pill-more-wrap" ref={desktopMoreRef}>
                <button
                  type="button"
                  className={`sidebar-pill sidebar-pill--more ${pillOverflowActive || desktopMoreOpen ? 'sidebar-pill--active' : ''}`}
                  onClick={() => setDesktopMoreOpen((prev) => !prev)}
                  aria-expanded={desktopMoreOpen}
                  aria-haspopup="menu"
                >
                  <span>{t('nav.more')}</span>
                  <ChevronDown size={14} strokeWidth={2} aria-hidden="true" />
                </button>
                {desktopMoreOpen && (
                  <div className="sidebar-pill-more-menu" role="menu">
                    {pillOverflowItems.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        role="menuitem"
                        className={`sidebar-pill-more-item ${activeView === item.id ? 'sidebar-pill-more-item--active' : ''}`}
                        onClick={() => handleDesktopNav(item.id)}
                      >
                        <span className="sidebar-pill-more-icon" aria-hidden="true">{item.icon}</span>
                        <span>{t(item.labelKey)}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
          {(headerAction || showSettings) && (
            <div className="sidebar-pill-actions">
              {headerAction}
              {showSettings && (
                <button
                  type="button"
                  className={`sidebar-pill-settings ${activeView === 'settings' ? 'sidebar-pill-settings--active' : ''}`}
                  onClick={() => handleDesktopNav('settings')}
                  title={t('nav.settings')}
                  aria-label={t('nav.settings')}
                  aria-current={activeView === 'settings' ? 'page' : undefined}
                >
                  <Settings size={18} strokeWidth={1.75} />
                </button>
              )}
            </div>
          )}
        </nav>
      ) : (
        <nav
          className={`sidebar sidebar--desktop sidebar--${position}`}
          aria-label={t('nav.mainNavigation')}
          style={position === 'bottom' ? { display: 'none' } : undefined}
        >
          {/* Beacon logo */}
          <div className="sidebar-logo">
            <img src={beaconIcon} alt="Beacon" width={32} height={32} />
          </div>

          {/* Main nav icons */}
          <div className="sidebar-nav-group">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`sidebar-icon ${activeView === item.id ? 'sidebar-icon--active' : ''}`}
                onClick={() => onChangeView(item.id)}
                title={t(item.labelKey)}
                aria-label={t(item.labelKey)}
              >
                {item.icon}
              </button>
            ))}
          </div>

          {/* Divider */}
          <div className="sidebar-divider" />

          {/* Bottom utility icons */}
          {showSettings && (
          <div className="sidebar-nav-group sidebar-nav-group--bottom">
            <button
              type="button"
              className={`sidebar-icon ${activeView === 'settings' ? 'sidebar-icon--active' : ''}`}
              onClick={() => onChangeView('settings')}
              title={t('nav.settings')}
              aria-label={t('nav.settings')}
            >
              <Settings size={ICON_SIZE} strokeWidth={STROKE_WIDTH} />
            </button>
          </div>
          )}
        </nav>
      )}

      {/* Slot above the bottom nav. The Call button docks here when this bar is the layout in use. */}
      <div className="intercom-dock" data-intercom-dock="" />

      {/* Mobile bottom tab bar (hidden on desktop via CSS) */}
      <nav className="mobile-tab-bar" aria-label={t('nav.mainNavigation')}>
        {mobileTabItems.map((item) => {
          const label = t(NAV_LABEL_OVERRIDES[item.id] ?? item.labelKey);
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`mobile-tab ${isActive ? 'mobile-tab--active' : ''}`}
              onClick={() => handleMobileNav(item.id)}
              aria-label={label}
              aria-current={isActive ? 'page' : undefined}
            >
              {item.icon}
              <span className="mobile-tab-label">{label}</span>
            </button>
          );
        })}
        {/* More button */}
        {showMore && (
        <button
          type="button"
          className={`mobile-tab ${mobileMoreOpen || mobileOverflowActive ? 'mobile-tab--active' : ''}`}
          onClick={() => setMobileMoreOpen((prev) => !prev)}
          aria-label={t('nav.more')}
          aria-expanded={mobileMoreOpen}
        >
          <MoreHorizontal size={ICON_SIZE} strokeWidth={STROKE_WIDTH} />
          <span className="mobile-tab-label">{t('nav.more')}</span>
        </button>
        )}

        {/* Overflow menu */}
        {mobileMoreOpen && (
          <>
            <div
              className="mobile-more-backdrop"
              onClick={() => setMobileMoreOpen(false)}
            />
            <div className="mobile-more-menu">
              <div className="mobile-more-header">
                <span className="mobile-more-title">{t('nav.more')}</span>
                <button
                  type="button"
                  className="mobile-more-close"
                  onClick={() => setMobileMoreOpen(false)}
                  aria-label={t('nav.closeMenu')}
                >
                  <X size={20} strokeWidth={2} />
                </button>
              </div>
              {mobileOverflowItems.map((item) => {
                const label = t(NAV_LABEL_OVERRIDES[item.id] ?? item.labelKey);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`mobile-more-item ${activeView === item.id ? 'mobile-more-item--active' : ''}`}
                    onClick={() => handleMobileNav(item.id)}
                  >
                    {item.icon}
                    <span>{label}</span>
                  </button>
                );
              })}
              {showSettings && (
              <button
                type="button"
                className={`mobile-more-item ${activeView === 'settings' ? 'mobile-more-item--active' : ''}`}
                onClick={() => handleMobileNav('settings')}
              >
                <Settings size={ICON_SIZE} strokeWidth={STROKE_WIDTH} />
                <span>{t('nav.settings')}</span>
              </button>
              )}
            </div>
          </>
        )}
      </nav>
    </>
  );
}
