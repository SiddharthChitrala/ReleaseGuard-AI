import { describe, expect, test } from '@jest/globals';
import { buildReleaseReport } from '../src/resolvers/reports/releaseReportBuilder.js';

describe('buildReleaseReport', () => {
  test('builds an executive report from the dashboard data shape', () => {
    const report = buildReleaseReport({
      projectKey: 'KAN',
      issues: [
        {
          key: 'KAN-1',
          summary: 'Critical issue',
          status: 'Open',
          riskScore: 80,
          riskLevel: 'Critical',
          riskReasons: ['Unresolved critical bug'],
        },
        {
          key: 'KAN-2',
          summary: 'Completed issue',
          status: 'Done',
          resolution: 'Done',
          riskScore: 0,
          riskLevel: 'Low',
        },
      ],
      readiness: {
        score: 62,
        status: 'At Risk',
        releaseDecision: 'No-Go',
        explanation: 'Outstanding work remains.',
      },
      dependencies: {
        dependencies: [
          { sourceKey: 'KAN-1', targetKey: 'KAN-2', unresolved: true },
        ],
      },
      recommendations: [
        {
          priority: 'Critical',
          title: 'Resolve critical work',
          description: 'Resolve the outstanding critical issue.',
          issueKeys: ['KAN-1'],
        },
      ],
    });

    expect(report.projectKey).toBe('KAN');
    expect(report.executiveSummary.totalIssues).toBe(2);
    expect(report.executiveSummary.unresolvedIssues).toBe(1);
    expect(report.executiveSummary.resolvedIssues).toBe(1);
    expect(report.executiveSummary.criticalIssues).toBe(1);
    expect(report.dependencies.total).toBe(1);
    expect(report.dependencies.unresolved).toBe(1);
    expect(report.recommendations).toHaveLength(1);
  });

  test('supports structured analysis and rejects invalid data', () => {
    const report = buildReleaseReport({
      projectKey: 'KAN',
      analysis: { issues: [] },
      readiness: {},
      dependencies: { dependencies: [] },
    });

    expect(report.executiveSummary.totalIssues).toBe(0);
    expect(report.executiveSummary.readinessStatus).toBe('Insufficient Data');
    expect(() => buildReleaseReport(null)).toThrow(
      'Valid dashboard analysis is required.'
    );
  });
});
