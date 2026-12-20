import { describe, expect, test } from '@jest/globals';
import { generateRecommendations } from '../src/resolvers/engines/recommendationEngine.js';

const issue = (key, extra = {}) => ({
  key, status: 'To Do', resolution: null, riskLevel: 'Low', riskReasons: [], ...extra,
});
const titles = (recs) => recs.map((r) => r.title);

describe('generateRecommendations', () => {
  test('critical, high and overdue issues each get their own recommendation', () => {
    const recs = generateRecommendations({
      issues: [
        issue('P-1', { riskLevel: 'Critical' }),
        issue('P-2', { riskLevel: 'High' }),
        issue('P-3', { riskReasons: ['Past its due date'] }),
      ],
    }, { score: 40, status: 'Not Ready' });
    expect(titles(recs)).toEqual(expect.arrayContaining([
      'Resolve critical release risks', 'Address high-risk issues',
      'Review overdue work', 'Review outstanding project work', 'Review the release decision',
    ]));
    expect(recs.find((r) => r.title === 'Resolve critical release risks').issueKeys).toEqual(['P-1']);
  });

  test('a clean project gets only the monitoring recommendation', () => {
    const recs = generateRecommendations({
      issues: [issue('P-1', { status: 'Done', resolution: 'Done' })],
    }, { score: 100, status: 'Ready' });
    expect(titles(recs)).toEqual(['Continue release monitoring']);
  });

  test('no review-release recommendation when readiness is null or high', () => {
    expect(titles(generateRecommendations({ issues: [] }, { score: null }))).not.toContain('Review the release decision');
    expect(titles(generateRecommendations({ issues: [] }, { score: 90 }))).not.toContain('Review the release decision');
  });

  test('resolved issues are never listed as outstanding work', () => {
    const recs = generateRecommendations({
      issues: [issue('P-1', { status: 'Complete', statusCategory: 'done' })],
    }, { score: 100 });
    expect(titles(recs)).not.toContain('Review outstanding project work');
  });
});
