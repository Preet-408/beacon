import { describe, expect, it } from 'vitest';
import {
  isChoreOrFamilyTaskEntity,
  isNonTaskTodoEntity,
  selectTaskTodoEntities,
  type HaTodoState,
} from './useDashboardTasks';

function todo(entity_id: string, friendly_name: string, state = '3'): HaTodoState {
  return { entity_id, state, attributes: { friendly_name } };
}

describe('selectTaskTodoEntities', () => {
  it('excludes shopping, grocery, Santa/wish, travel/packing, and unfiltered personal/Alexa to-do lists', () => {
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
    expect(selected).toEqual([]);
  });

  it('includes TaskMate child lists and explicit chore/family-task lists while skipping notes, projects, and unavailable lists', () => {
    const states: HaTodoState[] = [
      todo('todo.notes', 'Notes'),
      todo('todo.travel', 'Travel'),
      todo('todo.projects', 'Projects'),
      todo('todo.offline_chores', 'Offline Chores', 'unavailable'),
      todo('todo.family_tasks', 'Family Tasks'),
      todo('todo.kids_chores', 'Kids Chores'),
      todo('todo.gurbaaz', 'Gurbaaz'),
    ];

    const selected = selectTaskTodoEntities(states, [], ['todo.gurbaaz']);
    expect(selected.map((s) => s.entity_id)).toEqual([
      'todo.gurbaaz',
      'todo.kids_chores',
      'todo.family_tasks',
    ]);
  });

  it('classifies non-chore lists and explicit family chore/task lists accurately', () => {
    expect(isNonTaskTodoEntity('todo.shopping_list', 'List')).toBe(true);
    expect(isNonTaskTodoEntity('todo.custom', 'Costco Run')).toBe(true);
    expect(isNonTaskTodoEntity('todo.custom', 'Christmas List')).toBe(true);
    expect(isNonTaskTodoEntity('todo.harpreetbola_live_com_travel', 'travel')).toBe(true);
    expect(isNonTaskTodoEntity('todo.family_chores', 'Family Chores')).toBe(false);

    expect(isChoreOrFamilyTaskEntity('todo.chores', 'Chores')).toBe(true);
    expect(isChoreOrFamilyTaskEntity('todo.family_tasks', 'Family Tasks')).toBe(true);
    expect(isChoreOrFamilyTaskEntity('todo.household_todo', 'Household To-Do')).toBe(true);
    expect(isChoreOrFamilyTaskEntity('todo.harpreetbola_live_com_to_do_list', 'To-do list')).toBe(false);
    expect(isChoreOrFamilyTaskEntity('todo.harpreetbola_live_com_travel', 'travel')).toBe(false);
  });
});
