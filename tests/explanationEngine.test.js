import { describe, expect, test } from '@jest/globals';
import { buildExplanation } from '../src/resolvers/engines/explanationEngine.js';

describe('deterministic explanation engine', () => {
  test('explains unresolved work and critical evidence', () => {
    const explanation = buildExplanation({
      projectKey: 'KAN',
      issues: [
        {
          key: 'KAN-1',
          status: 'Open',
          riskLevel: 'Critical',
          riskReasons: ['Work remains unresolved'],
        },
        {
          key: 'KAN-2',
          status: 'Done',
          resolution: 'Done',
          riskLevel: 'Low',
        },
      ],
      readiness: {
        score: 79,
        status: 'Mostly Ready',
      },
      dependencies: { dependencies: [] },
      recommendations: [
        {
          priority: 'Critical',
          title: 'Resolve critical work',
          description: 'Resolve the outstanding critical issue.',
          issueKeys: ['KAN-1'],
        },
      ],
    });

    expect(explanation.readinessNarrative).toContain('79/100');
    expect(explanation.readinessNarrative).toContain('KAN-1');
    expect(explanation.riskEvidence[0]).toMatchObject({
      level: 'Critical',
      count: 1,
      issueKeys: ['KAN-1'],
    });
    expect(explanation.actionPlan[0].issueKeys).toEqual(['KAN-1']);
  });

  test('handles an empty project', () => {
    const explanation = buildExplanation({
      issues: [],
      readiness: {
        score: null,
        status: 'Insufficient Data',
      },
      dependencies: { dependencies: [] },
      recommendations: [],
    });

    expect(explanation.readinessNarrative).toContain('No Jira issues');
  });

  test('explains unresolved dependencies with issue keys', () => {
    const explanation = buildExplanation({
      issues: [
        { key: 'KAN-1', status: 'In Progress', riskLevel: 'Moderate' },
      ],
      readiness: { score: 60, status: 'At Risk' },
      dependencies: {
        dependencies: [
          {
            blockerKey: 'KAN-1',
            blockedKey: 'KAN-2',
            blockerStatus: 'In Progress',
            unresolved: true,
          },
        ],
      },
      recommendations: [],
    });

    expect(explanation.dependencyEvidence[0].text).toContain('KAN-1');
    expect(explanation.dependencyEvidence[0].text).toContain('KAN-2');
  });

  test('rejects invalid input', () => {
    expect(() => buildExplanation(null)).toThrow(
      'Valid dashboard analysis is required.'
    );
  });
});
