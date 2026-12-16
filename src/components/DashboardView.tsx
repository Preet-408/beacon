import { useState, useEffect, useMemo, useCallback, type ReactNode } from 'react';
import { isSameDay, startOfDay, addDays } from 'date-fns';
import { CalendarEvent, WeatherData } from '../types';
import { Chore, FamilyMember, isChoreAssignedTo } from '../types/family';
import { useFamilyEvents } from '../hooks/useFamilyEvents';
import { localDayKey } from '../api/date-keys';
import { isExcludedCalendarEvent, resolveCalendarExcludeConfig } from '../utils/calendar-excludes';
import { eventCoversLocalDay } from '../utils/month-grid';
import { useMealPlans } from '../hooks/useMealPlans';
import { useMealieMeals } from '../hooks/useMealieMeals';
import { useDashboardLayout } from '../hooks/useDashboardLayout';
import { cardRegistry } from './cards/registry';
import { DashboardRegionEditor } from './cards/DashboardRegionEditor';
import { DashboardGridStack } from './cards/DashboardGridStack';
import { DashboardViewTabs } from './cards/DashboardViewTabs';
import { ClockWeatherCard } from './cards/ClockWeatherCard';
import { FamilyCalendarCard } from './cards/FamilyCalendarCard';
import { AgendaTodayCard } from './cards/AgendaTodayCard';
import { AgendaWeekCard } from './cards/AgendaWeekCard';
import { MenuCard } from './cards/MenuCard';
import { TasksCard } from './cards/TasksCard';
import { GrocyExpiringCard, GrocyMissingCard } from './cards/GrocyStatusCard';
import type { TaskmateUser } from '../types/taskmate';
import { DashboardCard, DashboardCardContext, DashboardRegionLayout, TodoItem } from '../types/dashboard-cards';
import { NextUpCard } from './NextUpCard';
import { useTranslation } from '../i18n';
import { addIngredientsToGroceryList } from '../api/grocery-write';
import type { HomeSensorPick } from '../home-sensors/types';

export type { TodoItem } from '../types/dashboard-cards';

interface DashboardViewProps {
  events: CalendarEvent[];
  weather: WeatherData | null;
  chores: Chore[];
  completedChoreIds: Set<string>;
  onToggleChore: (choreId: string) => void;
  guestCheckedChoreIds?: ReadonlySet<string>;
  todoItems?: TodoItem[];
  onToggleTodo?: (uid: string, currentStatus: string, listId?: string) => void;
  onWeatherClick?: () => void;
  onEventClick?: (event: CalendarEvent) => void;
  members?: FamilyMember[];
  taskmateUsers?: TaskmateUser[];
  layout?: 'default' | 'classic' | 'compact';
  advancedDashboard?: boolean;
  timeFormat: '12h' | '24h';
  selectedDate: Date;
  onSelectedDateChange: (date: Date) => void;
  /** Selected day is not in the fetched window yet. */
  eventsLoading?: boolean;
  isDayLoaded?: (day: Date) => boolean;
  onPlanMeals?: () => void;
  groceryListId?: string;
  grocyExpiringEnabled?: boolean;
  grocyMissingEnabled?: boolean;
  guestActive?: boolean;
  homeSensorsEnabled?: boolean;
  homeSensors?: HomeSensorPick[];
  /** Settings → Integrations → Grocy. The shopping card reads this from context. */
  grocyEnabled?: boolean;
  /** Home Assistant connection for the shopping card's Grocy list. */
  connected?: boolean;
  /** Show the floating "Edit Dashboard" button when not currently editing. */
  showEditToggle?: boolean;
  /** Allow layout edit mode (false when kiosk is locked or guest mode is active). */
  canEditDashboard?: boolean;
  /** Start in edit mode (e.g. launched from Settings → Display). */
  initialEditMode?: boolean;
  /** Notifies the parent when dashboard edit mode enters or exits. */
  onEditModeChange?: (editing: boolean) => void;
  /** Compact quick-add control docked into the mobile top header beside date/weather. */
  mobileHeaderAction?: ReactNode;
}

function GrocySidebarCards({ expiring, missing }: { expiring: boolean; missing: boolean }) {
  if (!expiring && !missing) return null;
  return (
    <>
      <GrocyExpiringCard enabled={expiring} />
      <GrocyMissingCard enabled={missing} />
    </>
  );
}

function renderCard(card: DashboardCard, context: DashboardCardContext) {
  const definition = cardRegistry[card.type];
  if (!definition) return null;
  const Component = definition.component;
  return <Component key={card.id} config={card.config} context={context} />;
}

export function DashboardView({
  events,
  weather,
  chores,
  completedChoreIds,
  onToggleChore,
  guestCheckedChoreIds,
  todoItems = [],
  onToggleTodo,
  onWeatherClick,
  onEventClick,
  members = [],
  taskmateUsers = [],
  layout = 'default',
  advancedDashboard = false,
  timeFormat,
  selectedDate,
  onSelectedDateChange,
  eventsLoading = false,
  isDayLoaded,
  onPlanMeals,
  groceryListId = 'beacon-shopping',
  grocyExpiringEnabled = false,
  grocyMissingEnabled = false,
  guestActive = false,
  homeSensorsEnabled = false,
  homeSensors = [],
  grocyEnabled = false,
  connected = false,
  showEditToggle,
  canEditDashboard,
  initialEditMode = false,
  onEditModeChange,
  mobileHeaderAction,
}: DashboardViewProps) {
  const { t } = useTranslation();
  const [now, setNow] = useState(new Date());
  const [selectedMemberFilter, setSelectedMemberFilter] = useState<string | null>(null);
  const allowEdit = canEditDashboard ?? !guestActive;
  const allowEditToggle = showEditToggle ?? allowEdit;
  const [editMode, setEditMode] = useState(initialEditMode && allowEdit);

  const updateEditMode = useCallback((next: boolean) => {
    const resolved = next && allowEdit;
    setEditMode(resolved);
    onEditModeChange?.(resolved);
  }, [allowEdit, onEditModeChange]);

  useEffect(() => {
    if (initialEditMode && allowEdit) {
      setEditMode(true);
    }
  }, [initialEditMode, allowEdit]);

  useEffect(() => {
    if (!allowEdit && editMode) {
      setEditMode(false);
      onEditModeChange?.(false);
    }
  }, [allowEdit, editMode, onEditModeChange]);

  const showEditButton = editMode || (allowEditToggle && allowEdit);

  const toggleMemberFilter = (memberId: string) => {
    setSelectedMemberFilter((prev) => (prev === memberId ? null : memberId));
  };

  const goToPreviousDay = () => onSelectedDateChange(addDays(selectedDate, -1));
  const goToNextDay = () => onSelectedDateChange(addDays(selectedDate, 1));
  const goToToday = () => onSelectedDateChange(startOfDay(new Date()));
  const isViewingToday = isSameDay(selectedDate, startOfDay(now));

  const filteredChores = selectedMemberFilter
    ? chores.filter((c) => isChoreAssignedTo(c, selectedMemberFilter))
    : chores;

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const { byMember, other } = useFamilyEvents(events, members, selectedDate);
  const mealPlans = useMealPlans();
  const { todaysMenu } = mealPlans;
  const todayKey = localDayKey();
  const mealie = useMealieMeals(todayKey, todayKey);
  const addIngredients = useCallback(async (ingredients: string[]) => {
    await addIngredientsToGroceryList(ingredients, groceryListId);
  }, [groceryListId]);
  const { layout: regions, updateLayout, views, activeViewId, setActiveViewId, addView, renameView, removeView } = useDashboardLayout(layout);

  const updateRegion = (region: keyof DashboardRegionLayout, cards: DashboardCard[]) => {
    updateLayout({ ...regions, [region]: cards });
  };

  // Events covering the currently selected day (including multi-day spans),
  // excluding device/appliance schedules, used by the fallback view.
  const todayEvents = useMemo(() => {
    const selectedKey = localDayKey(selectedDate);
    const excludes = resolveCalendarExcludeConfig();
    return events
      .filter((e) => eventCoversLocalDay(e, selectedKey) && !isExcludedCalendarEvent(e, excludes))
      .sort((a, b) => (a.allDay !== b.allDay ? (a.allDay ? -1 : 1) : a.start.localeCompare(b.start)));
  }, [events, selectedDate]);

  // Group the next 7 days of events for the Classic "This Week" column
  // (starts tomorrow — today is covered by the Today column)
  const weekEvents = useMemo(() => {
    const start = addDays(startOfDay(new Date()), 1);
    const excludes = resolveCalendarExcludeConfig();
    const visibleEvents = events.filter((e) => !isExcludedCalendarEvent(e, excludes));
    return Array.from({ length: 7 }, (_, i) => {
      const day = addDays(start, i);
      const dayKey = localDayKey(day);
      const dayEvents = visibleEvents
        .filter((e) => eventCoversLocalDay(e, dayKey))
        .sort((a, b) => (a.allDay !== b.allDay ? (a.allDay ? -1 : 1) : a.start.localeCompare(b.start)));
      return { day, events: dayEvents };
    });
  }, [events]);

  const context: DashboardCardContext = {
    now,
    timeFormat,
    events,
    weather,
    onWeatherClick,
    mobileHeaderAction,
    onEventClick,
    members,
    selectedMemberFilter,
    toggleMemberFilter,
    byMember,
    other,
    selectedDate,
    isViewingToday,
    goToPreviousDay,
    goToNextDay,
    goToToday,
    eventsLoading,
    isDayLoaded,
    todayEvents,
    weekEvents,
    todaysMenu,
    mealieMeals: mealie.entries,
    mealieUnavailable: mealie.unavailable,
    mealPlan: {
      recipes: mealPlans.recipes,
      upsertMeal: mealPlans.upsertMeal,
      deleteMeal: mealPlans.deleteMeal,
      saveRecipe: mealPlans.saveRecipe,
      addIngredients,
    },
    onPlanMeals,
    todoItems,
    onToggleTodo,
    taskmateUsers,
    filteredChores,
    completedChoreIds,
    onToggleChore,
    guestCheckedChoreIds,
    guestActive,
    kidDisplay: false,
    homeSensorsEnabled,
    homeSensors,
    connected,
    grocyEnabled,
  };

  // The legacy composition deliberately bypasses cards, GridStack, persisted
  // widget layouts, and edit mode. This preserves the pre-modular dashboard
  // until Advanced Dashboard is explicitly enabled in Appearance settings.
  if (!advancedDashboard) {
    if (layout === 'classic') {
      return (
        <div className="dashboard dashboard--classic">
        {isViewingToday && <NextUpCard events={events} members={members} timeFormat={timeFormat} />}
          <ClockWeatherCard config={{}} context={context} />
          <main className="dash-classic">
            <AgendaTodayCard config={{}} context={context} />
            <AgendaWeekCard config={{}} context={context} />
            <aside className="dash-classic-col dash-classic-sidebar">
              <MenuCard config={{}} context={context} />
              <TasksCard config={{}} context={context} />
              <GrocySidebarCards expiring={grocyExpiringEnabled} missing={grocyMissingEnabled} />
            </aside>
          </main>
        </div>
      );
    }

    return (
      <div className={`dashboard dashboard--${layout}`}>
        {isViewingToday && <NextUpCard events={events} members={members} timeFormat={timeFormat} />}
        <ClockWeatherCard config={{}} context={context} />
        <main className="dash-main">
          <FamilyCalendarCard config={{}} context={context} />
        </main>
        <aside className="dash-sidebar">
          <MenuCard config={{}} context={context} />
          <TasksCard config={{}} context={context} />
          <GrocySidebarCards expiring={grocyExpiringEnabled} missing={grocyMissingEnabled} />
        </aside>
      </div>
    );
  }

  // ─── Classic: clock + three agenda columns (Today | This Week | Tasks) ───
  if (layout === 'classic') {
    return (
      <div className="dashboard dashboard--classic dashboard--advanced">
        {showEditButton && (
          <button type="button" className="dash-edit-toggle" onClick={() => updateEditMode(!editMode)}>
            {editMode ? t('common.done') : t('dashboard.editDashboard')}
          </button>
        )}
        <div className="dash-topbar-region">
          {(views.length > 1 || editMode) && (
            <DashboardViewTabs
              views={views}
              activeViewId={activeViewId}
              editMode={editMode}
              onSelect={setActiveViewId}
              onAdd={addView}
              onRename={renameView}
              onRemove={removeView}
            />
          )}
            <DashboardGridStack
              region="topbar"
              cards={regions.topbar}
              context={context}
              editMode={editMode}
              onChange={(c) => updateRegion('topbar', c)}
            />
        </div>
        <main className="dash-classic">
          {editMode ? (
            <DashboardRegionEditor region="main" cards={regions.main} context={context} onChange={(c) => updateRegion('main', c)} resizable={false} />
          ) : (
            regions.main.map((card) => renderCard(card, context))
          )}
          <aside className="dash-classic-col dash-classic-sidebar">
            <DashboardGridStack
              region="sidebar"
              cards={regions.sidebar}
              context={context}
              editMode={editMode}
              onChange={(c) => updateRegion('sidebar', c)}
            />
            <GrocySidebarCards expiring={grocyExpiringEnabled} missing={grocyMissingEnabled} />
          </aside>
        </main>
      </div>
    );
  }

  return (
    <div className={`dashboard dashboard--${layout} dashboard--advanced`}>
      {/* ─── TOP BAR: Time + Date + Weather ─── */}
      {showEditButton && (
        <button type="button" className="dash-edit-toggle" onClick={() => updateEditMode(!editMode)}>
          {editMode ? t('common.done') : t('dashboard.editDashboard')}
        </button>
      )}
      <div className="dash-topbar-region">
        {(views.length > 1 || editMode) && (
          <DashboardViewTabs
            views={views}
            activeViewId={activeViewId}
            editMode={editMode}
            onSelect={setActiveViewId}
            onAdd={addView}
            onRename={renameView}
            onRemove={removeView}
          />
        )}
        <DashboardGridStack
          region="topbar"
          cards={regions.topbar}
          context={context}
          editMode={editMode}
          onChange={(c) => updateRegion('topbar', c)}
        />
      </div>

      {/* ─── MAIN: Per-member calendar columns ─── */}
      <main className="dash-main">
        <DashboardGridStack
          region="main"
          cards={regions.main}
          context={context}
          editMode={editMode}
          onChange={(c) => updateRegion('main', c)}
          stackFlow={layout === 'compact'}
        />
      </main>

      {/* ─── SIDEBAR: Menu + Tasks + Chores ─── */}
      <aside className="dash-sidebar">
        <DashboardGridStack
          region="sidebar"
          cards={regions.sidebar}
          context={context}
          editMode={editMode}
          onChange={(c) => updateRegion('sidebar', c)}
        />
        <GrocySidebarCards expiring={grocyExpiringEnabled} missing={grocyMissingEnabled} />
      </aside>
    </div>
  );
}
