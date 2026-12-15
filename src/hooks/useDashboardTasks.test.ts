import { describe, expect, it } from 'vitest';
import { isNonTaskTodoEntity, selectTaskTodoEntities, type HaTodoState } from './useDashboardTasks';

function todo(entity_id: string, friendly_name: string, state = '3'): HaTodoState {
  return { entity_id, state, attributes: { friendly_name } };
}

describe('selectTaskTodoEntities', () => {
  it('excludes shopping, grocery, and Santa/wish lists even when groceryListIds only lists one shopping entity', () => {
    const states: HaTodoState[] = [
      todo('todo.harpreetbola_live_com_baz_list_for_santa', 'baz list for santa'),
      todo('todo.harpreetbola_live_com_grocery', 'grocery'),
      todo('todo.harpreetbola_live_com_shopping_list', 'Shopping list'),
      todo('todo.harpreetbola_live_com_son_s_christmas_wish_list', "son's christmas wish list"),
      todo('todo.harpreetbola_live_com_travel', 'travel'),
      todo('todo.harpreetbola_live_com_to_do_list', 'To-do list'),
      todo('todo.shopping_list', 'Shopping list'),
    ];

    const selected = selectTaskTodoEntities(states, ['todo.shopping_list']);
    expect(selected.map((s) => s.entity_id)).toEqual([
      'todo.harpreetbola_live_com_to_do_list',
      'todo.harpreetbola_live_com_travel',
    ]);
  });

  it('skips unavailable todo entities and prioritizes explicit to-do/task lists', () => {
    const states: HaTodoState[] = [
      todo('todo.notes', 'Notes'),
      todo('todo.travel', 'Travel'),
      todo('todo.projects', 'Projects'),
      todo('todo.offline_tasks', 'Offline Tasks', 'unavailable'),
      todo('todo.family_tasks', 'Family Tasks'),
    ];

    const selected = selectTaskTodoEntities(states);
    expect(selected.map((s) => s.entity_id)).toEqual([
      'todo.family_tasks',
      'todo.notes',
      'todo.travel',
    ]);
  });

  it('detects grocery and wish lists from either entity_id or friendly_name', () => {
    expect(isNonTaskTodoEntity('todo.shopping_list', 'List')).toBe(true);
    expect(isNonTaskTodoEntity('todo.custom', 'Costco Run')).toBe(true);
    expect(isNonTaskTodoEntity('todo.custom', 'Christmas List')).toBe(true);
    expect(isNonTaskTodoEntity('todo.family_todo', 'To-do list')).toBe(false);
  });
});
