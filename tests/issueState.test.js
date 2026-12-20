import { describe, expect, test } from '@jest/globals';
import { isResolved } from '../src/resolvers/utils/issueState.js';

describe('isResolved', () => {
  test('status category "done" is resolved even with a custom status name', () => {
    expect(isResolved({ status: 'Complete', statusCategory: 'done' })).toBe(true);
    expect(isResolved({ status: 'Released', statusCategory: 'done' })).toBe(true);
    expect(isResolved({ status: 'Cancelled', statusCategory: 'done' })).toBe(true);
  });

  test('an in-progress category is unresolved even if the name looks done', () => {
    expect(isResolved({ status: 'Done-ish', statusCategory: 'indeterminate' })).toBe(false);
  });

  test('a resolution always means resolved', () => {
    expect(isResolved({ status: 'Weird', resolution: 'Fixed' })).toBe(true);
  });

  test('falls back to status names when no category exists', () => {
    expect(isResolved({ status: 'Done' })).toBe(true);
    expect(isResolved({ status: 'closed' })).toBe(true);
    expect(isResolved({ status: 'In Progress' })).toBe(false);
  });

  test('understands raw Jira link targets', () => {
    expect(isResolved({ key: 'X-1', fields: { status: { name: 'Done', statusCategory: { key: 'done' } } } })).toBe(true);
    expect(isResolved({ key: 'X-1', fields: { status: { name: 'To Do' }, resolution: { name: 'Fixed' } } })).toBe(true);
    expect(isResolved({ key: 'X-1', fields: { status: { name: 'To Do' } } })).toBe(false);
  });

  test('missing or invalid input is unresolved', () => {
    expect(isResolved(null)).toBe(false);
    expect(isResolved(undefined)).toBe(false);
    expect(isResolved({})).toBe(false);
  });
});
