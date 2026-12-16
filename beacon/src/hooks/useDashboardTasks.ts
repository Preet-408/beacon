import { useState, useEffect, useCallback, useMemo } from 'react';
import { hasToken, haFetch, callHaService } from '../api/ha-rest';
import { localDayKey } from '../api/date-keys';
import { useLocalTasks } from './useLocalTasks';
import { useTaskmate } from './useTaskmate';

export interface DashboardTodoItem {
  uid: string;
  summary: string;
  status: 'needs_action' | 'completed';
  listId: string;
  userId?: string;
}

export function useDashboardTasks(connected: boolean, groceryListIds: string[] = []) {
  const localTasks = useLocalTasks();
  const { users, listByUser, completions } = useTaskmate(connected);
  const [haItems, setHaItems] = useState<Omit<DashboardTodoItem, 'userId'>[]>([]);

  const taskmateListKey = Object.keys(listByUser).sort().join('\0');
  const taskmateListIds = useMemo(
    () => (taskmateListKey ? taskmateListKey.split('\0') : []),
    [taskmateListKey],
  );

  // Fetch HA todo items strictly for chore / family-task lists (plus TaskMate child lists)
  useEffect(() => {
    if (!connected && !hasToken()) return;

    async function fetchTasks() {
      try {
        const states = await haFetch('/api/states') as HaTodoState[];
        const todoEntities = selectTaskTodoEntities(states, groceryListIds, taskmateListIds);

        // Fetch items from up to 3 task lists
        const items: Omit<DashboardTodoItem, 'userId'>[] = [];
        for (const entity of todoEntities) {
          try {
            const result = await callHaService('todo', 'get_items', {
              entity_id: entity.entity_id,
            }, true) as {
              service_response?: Record<string, { items?: Array<{ uid: string; summary: string; status: string }> }>;
            };
            const entityItems = result?.service_response?.[entity.entity_id]?.items ?? [];
            for (const item of entityItems) {
              items.push({
                uid: item.uid,
                summary: item.summary,
                status: item.status as 'needs_action' | 'completed',
                listId: entity.entity_id,
              });
            }
          } catch { /* skip failed lists */ }
        }
        setHaItems(items);
      } catch (err) {
        console.warn('Failed to fetch dashboard tasks:', err);
      }
    }

    fetchTasks();
    const interval = setInterval(fetchTasks, 60_000);
    return () => clearInterval(interval);
  }, [connected, groceryListIds, taskmateListIds]);

  const items: DashboardTodoItem[] = useMemo(() => {
    const local: DashboardTodoItem[] = localTasks
      .getTasksForList('beacon-todo')
      .filter(t => t.status === 'needs_action' || (t.completedAt ? isToday(t.completedAt) : false))
      .map(t => ({
        uid: t.id,
        summary: t.summary,
        status: t.status,
        listId: 'beacon-todo',
      }));

    const fromHa: DashboardTodoItem[] = [];
    for (const i of haItems) {
      const userId = listByUser[i.listId]?.childId;
      if (i.status === 'needs_action' || userId != null) {
        fromHa.push({ ...i, userId });
      }
    }

    const done: DashboardTodoItem[] = completions.map(c => ({
      uid: c.uid,
      summary: c.summary,
      status: 'completed' as const,
      listId: '',
      userId: c.userId,
    }));

    const seen = new Set<string>();
    return [...local, ...fromHa, ...done].filter(it => {
      const key = `${it.userId ?? ''}:${it.uid}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [localTasks, haItems, listByUser, completions]);

  const toggleItem = useCallback(async (uid: string, currentStatus: string, listId?: string) => {
    // Check if it's a local item
    const localItem = localTasks.getTasksForList('beacon-todo').find(t => t.id === uid);
    if (localItem) {
      localTasks.toggleTask(uid);
      return;
    }

    const haItem = haItems.find(i => i.uid === uid && (listId == null || i.listId === listId))
      ?? haItems.find(i => i.uid === uid);
    if (!haItem) return;
    const newStatus = currentStatus === 'needs_action' ? 'completed' : 'needs_action';
    try {
      await callHaService('todo', 'update_item', {
        entity_id: haItem.listId,
        item: haItem.summary,
        status: newStatus,
      });
      setHaItems(prev => prev.map(i =>
        i.uid === uid && i.listId === haItem.listId
          ? { ...i, status: newStatus as 'needs_action' | 'completed' }
          : i
      ));
    } catch (err) {
      console.warn('Failed to toggle todo item:', err);
    }
  }, [localTasks, haItems]);

  return { items, toggleItem, users };
}

export interface HaTodoState {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown>;
}

const GROCERY_KEYWORDS = [
  'grocer', 'shopping', 'costco', 'walmart', 'target', 'store',
  'pantry', 'fridge', 'freezer', 'inventory', 'meal', 'supermarket', 'market',
];

const WISHLIST_KEYWORDS = [
  'wish list', 'wishlist', 'santa', 'gift list', 'christmas list',
];

const NON_CHORE_LIST_KEYWORDS = [
  'travel', 'packing', 'pack list', 'luggage', 'vacation', 'trip',
  'reminder', 'notes', 'memo', 'bucket list', 'movie', 'watch list',
  'watchlist', 'reading list', 'read list',
];

const CHORE_LIST_RE = /(?:^|[^a-z0-9])chores?(?:$|[^a-z0-9])/i;
const FAMILY_TASK_LIST_RE =
  /(?:^|[^a-z0-9])(?:family|household|home|kids?|children|beacon)[\s_-]+(?:tasks?|to[\s_-]?dos?|chores?)(?:$|[^a-z0-9])/i;

/**
 * Returns true when an HA todo entity represents a grocery/shopping list,
 * gift/Santa wish list, travel/packing list, or personal reminders/notes list
 * rather than household chores or family tasks.
 */
export function isNonTaskTodoEntity(entityId: string, friendlyName?: string): boolean {
  const combined = `${entityId} ${friendlyName ?? ''}`.toLowerCase();
  if (GROCERY_KEYWORDS.some((kw) => combined.includes(kw))) return true;
  if (WISHLIST_KEYWORDS.some((kw) => combined.includes(kw))) return true;
  if (NON_CHORE_LIST_KEYWORDS.some((kw) => combined.includes(kw))) return true;
  return false;
}

/**
 * Returns true when an HA todo entity explicitly represents a family/kids
 * chores or household tasks list (excluding unfiltered personal/Alexa to-do
 * and packing lists).
 */
export function isChoreOrFamilyTaskEntity(entityId: string, friendlyName?: string): boolean {
  if (isNonTaskTodoEntity(entityId, friendlyName)) return false;
  const slug = entityId.replace(/^todo\./, '');
  const combined = `${slug} ${friendlyName ?? ''}`;
  return CHORE_LIST_RE.test(combined) || FAMILY_TASK_LIST_RE.test(combined);
}

function taskListPriority(
  entityId: string,
  friendlyName: string,
  taskmateSet: ReadonlySet<string>,
): number {
  if (taskmateSet.has(entityId)) return 3;
  const slug = entityId.replace(/^todo\./, '');
  if (CHORE_LIST_RE.test(`${slug} ${friendlyName}`)) return 2;
  return 1;
}

/**
 * Selects up to 3 Home Assistant `todo.*` entities for the dashboard Tasks
 * card, scoped strictly to TaskMate child chore lists and explicit family
 * chores/tasks lists. Always filters out unavailable lists, grocery/shopping
 * lists, wish lists, travel/packing lists, and unfiltered personal/Alexa
 * reminder or generic to-do lists.
 */
export function selectTaskTodoEntities(
  states: readonly HaTodoState[],
  groceryListIds: readonly string[] = [],
  taskmateListIds: readonly string[] = [],
): HaTodoState[] {
  const taskmateSet = new Set(taskmateListIds);
  const eligible = states.filter((s) => {
    if (!s.entity_id.startsWith('todo.') || s.state === 'unavailable') return false;
    if (groceryListIds.includes(s.entity_id)) return false;
    if (taskmateSet.has(s.entity_id)) return true;
    const name = typeof s.attributes.friendly_name === 'string' ? s.attributes.friendly_name : '';
    return isChoreOrFamilyTaskEntity(s.entity_id, name);
  });

  return [...eligible]
    .sort((a, b) => {
      const aName = typeof a.attributes.friendly_name === 'string' ? a.attributes.friendly_name : '';
      const bName = typeof b.attributes.friendly_name === 'string' ? b.attributes.friendly_name : '';
      return taskListPriority(b.entity_id, bName, taskmateSet) - taskListPriority(a.entity_id, aName, taskmateSet);
    })
    .slice(0, 3);
}

function isToday(iso: string): boolean {
  const today = localDayKey();
  return today !== '' && localDayKey(iso) === today;
}
