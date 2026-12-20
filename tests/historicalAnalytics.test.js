import { describe, expect, test } from '@jest/globals';
import {
  analyseReleaseHistory,
  buildReleaseSnapshot,
} from '../src/resolvers/engines/historicalAnalyticsEngine.js';

describe('historical analytics', () => {
  test('reports a declining readiness trend', () => {
    const result = analyseReleaseHistory([
      {
        projectKey: 'KAN',
        createdAt: '2026-01-01T00:00:00.000Z',
        readinessScore: 92,
        unresolvedIssues: 3,
      },
      {
        projectKey: 'KAN',
        createdAt: '2026-02-01T00:00:00.000Z',
        readinessScore: 79,
        unresolvedIssues: 8,
      },
    ]);

    expect(result.trend).toBe('Declining');
    expect(result.readinessChange).toBe(-13);
    expect(result.unresolvedChange).toBe(5);
  });

  test('returns insufficient data for no snapshots', () => {
    expect(analyseReleaseHistory([])).toMatchObject({
      snapshots: [],
      trend: 'Insufficient Data',
      readinessChange: null,
    });
  });

  test('builds a snapshot from dashboard analysis', () => {
    const snapshot = buildReleaseSnapshot({
      projectKey: 'KAN',
      readiness: {
        score: 79,
        status: 'At Risk',
        releaseDecision: 'No-Go',
      },
      totalIssues: 12,
      unresolvedIssues: 5,
      criticalIssues: 1,
      highIssues: 2,
      dependencies: { unresolvedDependencies: 2 },
    });

    expect(snapshot.projectKey).toBe('KAN');
    expect(snapshot.readinessScore).toBe(79);
    expect(snapshot.unresolvedIssues).toBe(5);
    expect(snapshot.blockedIssues).toBe(2);
  });

  test('rejects snapshot data without a readiness score', () => {
    expect(() => buildReleaseSnapshot({
      projectKey: 'KAN',
      readiness: {},
    })).toThrow('A readiness score is required');
  });

  test('ignores malformed snapshots and snapshots for other projects', () => {
    const result = analyseReleaseHistory([
      null,
      { projectKey: 'KAN', createdAt: 'not-a-date', readinessScore: 80 },
      { projectKey: 'KAN', createdAt: '2026-03-01T00:00:00Z', readinessScore: 75 },
    ]);

    expect(result.snapshots).toHaveLength(1);
    expect(result.snapshots[0].readinessScore).toBe(75);
  });

  test('rejects readiness scores outside the supported range', () => {
    expect(() => buildReleaseSnapshot({
      projectKey: 'KAN',
      readiness: { score: 101 },
    })).toThrow('between 0 and 100');
  });

  test('filters history for the requested project', () => {
    const result = analyseReleaseHistory([
      {
        projectKey: 'KAN',
        createdAt: '2026-03-01T00:00:00Z',
        readinessScore: 75,
      },
      {
        projectKey: 'ABC',
        createdAt: '2026-03-02T00:00:00Z',
        readinessScore: 90,
      },
    ], 'KAN');

    expect(result.snapshots).toHaveLength(1);
    expect(result.snapshots[0].projectKey).toBe('KAN');
  });
});
