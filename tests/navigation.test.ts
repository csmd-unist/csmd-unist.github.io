import assert from 'node:assert/strict';
import { test } from 'node:test';
import { get_current_state, MENU_ITEMS } from '../src/lib/navigation.ts';

test('the menu keeps the order of the original site', () => {
  assert.deepEqual(
    MENU_ITEMS.map(({ label }) => label),
    ['Home', 'News', 'Research', 'Members', 'Publications', 'Lectures', 'Opening', 'Contact'],
  );
});

test('the current page and its parent menu are marked', () => {
  assert.equal(get_current_state('/research/', '/research/projects/'), 'true');
  assert.equal(get_current_state('/research/projects/', '/research/projects/'), 'page');
  assert.equal(get_current_state('/', '/news/'), undefined);
  assert.equal(get_current_state('/members/#alumni', '/members/'), undefined);
});
