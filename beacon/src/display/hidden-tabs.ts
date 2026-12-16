/**
 * Sidebar tabs a parent can hide under Settings → Appearance, in sidebar
 * order. Hiding only takes a tab out of the menus: its page still opens by
 * number key or a beacon_navigate event. Settings is not listed: it always
 * stays, so nothing can be hidden for good. The sidebar's own view type is
 * built from this list.
 */
export const HIDEABLE_TABS = [
  'dashboard',
  'calendar',
  'chores',
  'grocery',
  'meals',
  'tasks',
  'leaderboard',
  'rewards',
  'music',
  'photos',
  'timer',
  'weather',
] as const;

export type HideableTab = (typeof HIDEABLE_TABS)[number];

/** Every sidebar view: the hideable tabs plus Settings. */
type NavView = HideableTab | 'settings';

/** Slots in the phone's bottom tab bar, before the More button. */
export const MOBILE_TAB_SLOTS = 4;

/** Tabs that get the bottom-bar slots first, matching the top pill bar order. */
const MOBILE_TAB_PREFERENCE: readonly NavView[] = ['dashboard', 'calendar', 'tasks', 'meals'];

/**
 * Known ids only, each once, in sidebar order. At least one tab stays
 * visible: a list that would hide every tab keeps the dashboard.
 */
export function normalizeHiddenTabs(value: unknown): HideableTab[] {
  if (!Array.isArray(value)) return [];
  const wanted = new Set(value.filter((id): id is string => typeof id === 'string'));
  const hidden = HIDEABLE_TABS.filter((id) => wanted.has(id));
  if (hidden.length === HIDEABLE_TABS.length) return hidden.filter((id) => id !== 'dashboard');
  return hidden;
}

/** Settings is never hidden. */
export function isTabHidden(hidden: readonly string[], view: NavView): boolean {
  return view !== 'settings' && hidden.includes(view);
}

/**
 * Split the shown tabs between the phone's bottom bar and its More menu.
 * The primary four keep their unified pill-bar order (`Today | Calendar | Tasks | Meals`);
 * a hidden tab's slot goes to the next shown tab in sidebar order. Overflow keeps sidebar order.
 */
export function splitMobileTabs<T extends NavView>(
  visible: readonly T[],
  slots: number = MOBILE_TAB_SLOTS,
): { bar: T[]; more: T[] } {
  const byId = new Map<NavView, T>(visible.map((id) => [id, id]));
  const preferred: T[] = [];
  for (const id of MOBILE_TAB_PREFERENCE) {
    const match = byId.get(id);
    if (match !== undefined) preferred.push(match);
  }
  const others = visible.filter((id) => !MOBILE_TAB_PREFERENCE.includes(id));
  const bar = [...preferred, ...others].slice(0, slots);
  const chosen = new Set<T>(bar);
  return {
    bar,
    more: visible.filter((id) => !chosen.has(id)),
  };
}
