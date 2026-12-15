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

  // Fetch HA todo items for task-type lists
  useEffect(() => {
    if (!connected && !hasToken()) return;

    async function fetchTasks() {
      try {
        // Get the non-grocery HA todo entities, prioritizing explicit task/to-do lists
        const states = await haFetch('/api/states') as HaTodoState[];
        const todoEntities = selectTaskTodoEntities(states, groceryListIds);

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
  }, [connected, groceryListIds]);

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

const EXPLICIT_TASK_KEYWORDS = [
  'to-do', 'to_do', 'todo', 'task', 'chore', 'errand',
];

/**
 * Returns true when an HA todo entity represents a grocery/shopping list or a
 * gift/Santa wish list rather than household tasks.
 */
export function isNonTaskTodoEntity(entityId: string, friendlyName?: string): boolean {
  const combined = `${entityId} ${friendlyName ?? ''}`.toLowerCase();
  if (GROCERY_KEYWORDS.some((kw) => combined.includes(kw))) return true;
  if (WISHLIST_KEYWORDS.some((kw) => combined.includes(kw))) return true;
  return false;
}

function isExplicitTaskList(entityId: string, friendlyName?: string): boolean {
  // Every entity id starts with "todo.", so ignore the domain prefix.
  const combined = `${entityId.replace(/^todo\./, "")} ${friendlyName ?? ''}`.toLowerCase();
  return EXPLICIT_TASK_KEYWORDS.some((kw) => combined.includes(kw));
}

/**
 * Selects up to 3 Home Assistant `todo.*` entities for the dashboard Tasks
 * card. Always filters out unavailable lists, explicitly configured grocery
 * lists, grocery/shopping lists by id or friendly name, and gift/wish lists,
 * sorting explicit to-do/task lists first.
 */
export function selectTaskTodoEntities(
  states: readonly HaTodoState[],
  groceryListIds: readonly string[] = [],
): HaTodoState[] {
  const eligible = states.filter((s) => {
    if (!s.entity_id.startsWith('todo.') || s.state === 'unavailable') return false;
    if (groceryListIds.includes(s.entity_id)) return false;
    const name = typeof s.attributes.friendly_name === 'string' ? s.attributes.friendly_name : '';
    return !isNonTaskTodoEntity(s.entity_id, name);
  });

  return [...eligible]
    .sort((a, b) => {
      const aName = typeof a.attributes.friendly_name === 'string' ? a.attributes.friendly_name : '';
      const bName = typeof b.attributes.friendly_name === 'string' ? b.attributes.friendly_name : '';
      return Number(isExplicitTaskList(b.entity_id, bName)) - Number(isExplicitTaskList(a.entity_id, aName));
    })
    .slice(0, 3);
}

function isToday(iso: string): boolean {
  const today = localDayKey();
  return today !== '' && localDayKey(iso) === today;
}
