import { describe, expect, test } from '@jest/globals';
import { projectIssues } from './fixtures/projectIssues.js';
import { analyseProjectRisks } from '../src/resolvers/engines/riskEngine.js';
import { calculateReadiness } from '../src/resolvers/engines/readinessEngine.js';
import { generateRecommendations } from '../src/resolvers/engines/recommendationEngine.js';

describe('ReleaseGuard AI intelligence', () => {
  test('identifies unresolved project work', () => {
    const analysis = analyseProjectRisks(projectIssues);

    expect(analysis.totalIssues).toBe(3);
    expect(analysis.unresolvedIssues).toBe(2);
  });

  test('does not declare unfinished project fully ready', () => {
    const analysis = analyseProjectRisks(projectIssues);
    const readiness = calculateReadiness(analysis);

    expect(readiness.score).toBeLessThan(100);
  });

  test('recommends reviewing outstanding work', () => {
    const analysis = analyseProjectRisks(projectIssues);
    const readiness = calculateReadiness(analysis);
    const recommendations = generateRecommendations(analysis, readiness);

    expect(
      recommendations.some((item) =>
        item.title === 'Review outstanding project work'
      )
    ).toBe(true);
  });

  test('returns insufficient data for an empty project', () => {
    const analysis = analyseProjectRisks([]);
    const readiness = calculateReadiness(analysis);

    expect(readiness.score).toBeNull();
    expect(readiness.status).toBe('Insufficient Data');
  });
});
