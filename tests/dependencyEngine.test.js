import { describe, expect, test } from '@jest/globals';
import { analyseDependencies } from '../src/resolvers/engines/dependencyEngine.js';

describe('Dependency Engine', () => {
  test('identifies an unresolved blocker', () => {
    const issues = [
      {
        key: 'KAN-1',
        status: 'In Progress',
        links: [
          {
            type: {
              outward: 'blocks',
              inward: 'is blocked by',
            },
            outwardIssue: {
              key: 'KAN-2',
              status: 'To Do',
            },
          },
        ],
      },
    ];

    const result = analyseDependencies(issues);

    expect(result.totalDependencies).toBe(1);
    expect(result.unresolvedDependencies).toBe(1);
    expect(result.dependencies[0].blockerKey).toBe('KAN-1');
    expect(result.dependencies[0].blockedKey).toBe('KAN-2');
  });

  test('identifies a completed blocker', () => {
    const issues = [
      {
        key: 'KAN-1',
        status: 'Done',
        resolution: 'Done',
        links: [
          {
            type: {
              outward: 'blocks',
              inward: 'is blocked by',
            },
            outwardIssue: {
              key: 'KAN-2',
              status: 'In Progress',
            },
          },
        ],
      },
    ];

    const result = analyseDependencies(issues);

    expect(result.totalDependencies).toBe(1);
    expect(result.unresolvedDependencies).toBe(0);
  });

  test('handles reverse-direction Jira relationships', () => {
    const issues = [
      {
        key: 'KAN-2',
        status: 'Blocked',
        links: [
          {
            type: {
              outward: 'blocks',
              inward: 'is blocked by',
            },
            inwardIssue: {
              key: 'KAN-1',
              status: 'In Progress',
            },
          },
        ],
      },
    ];

    const result = analyseDependencies(issues);

    expect(result.dependencies[0].blockerKey).toBe('KAN-1');
    expect(result.dependencies[0].blockedKey).toBe('KAN-2');
    expect(result.unresolvedDependencies).toBe(1);
  });

  test('does not count duplicate relationships twice', () => {
    const link = {
      type: {
        outward: 'blocks',
        inward: 'is blocked by',
      },
      outwardIssue: {
        key: 'KAN-2',
        status: 'To Do',
      },
    };

    const issues = [
      { key: 'KAN-1', status: 'In Progress', links: [link] },
      { key: 'KAN-1', status: 'In Progress', links: [link] },
    ];

    const result = analyseDependencies(issues);

    expect(result.totalDependencies).toBe(1);
  });

  test('ignores missing linked issue details', () => {
    const issues = [
      {
        key: 'KAN-1',
        status: 'In Progress',
        links: [
          {
            type: {
              outward: 'blocks',
              inward: 'is blocked by',
            },
          },
        ],
      },
    ];

    const result = analyseDependencies(issues);

    expect(result.totalDependencies).toBe(0);
    expect(result.unresolvedDependencies).toBe(0);
  });

  test('returns empty results when no dependencies exist', () => {
    const result = analyseDependencies([
      { key: 'KAN-1', links: [] },
    ]);

    expect(result.totalDependencies).toBe(0);
    expect(result.unresolvedDependencies).toBe(0);
    expect(result.dependencies).toEqual([]);
  });
});
