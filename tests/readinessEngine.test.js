import { describe, expect, test } from '@jest/globals';
import { calculateReadiness } from '../src/resolvers/engines/readinessEngine.js';

// Build N identical unresolved issues at a given risk score, with the level
// the risk engine would assign (>=70 Critical, >=40 High, >=20 Moderate).
function scoreFor(riskScore, n = 10) {
  const riskLevel = riskScore >= 70 ? 'Critical' : riskScore >= 40 ? 'High'
    : riskScore >= 20 ? 'Moderate' : 'Low';
  const issues = Array.from({ length: n }, (_, i) => ({
    key: `P-${i}`, status: 'To Do', resolution: null, riskScore, riskLevel,
  }));
  return calculateReadiness({
    issues,
    criticalIssues: riskLevel === 'Critical' ? n : 0,
    highIssues: riskLevel === 'High' ? n : 0,
  }).score;
}

describe('readinessEngine', () => {
  test('readiness never increases as issue risk increases (0..100)', () => {
    let previous = Infinity;
    for (let risk = 0; risk <= 100; risk += 1) {
      const score = scoreFor(risk);
      expect({ risk, score, ok: score <= previous })
        .toEqual({ risk, score, ok: true });
      previous = score;
    }
  });

  test('crossing from High (69) to Critical (70) does not raise readiness', () => {
    expect(scoreFor(70)).toBeLessThanOrEqual(scoreFor(69));
  });

  test('score is always an integer within 0..100', () => {
    for (const risk of [0, 25, 50, 75, 100]) {
      const s = scoreFor(risk);
      expect(Number.isInteger(s)).toBe(true);
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThanOrEqual(100);
    }
  });

  test('a fully resolved, zero-risk project is Ready', () => {
    const r = calculateReadiness({
      issues: [{ key: 'P-1', status: 'Done', resolution: 'Done', riskScore: 0, riskLevel: 'Low' }],
    });
    expect(r.score).toBe(100);
    expect(r.status).toBe('Ready');
  });

  test('an all-critical unresolved project is Not Ready', () => {
    expect(calculateReadiness({
      issues: [{ key: 'P-1', status: 'To Do', riskScore: 90, riskLevel: 'Critical' }],
      criticalIssues: 1,
    }).status).toBe('Not Ready');
  });

  test('an empty project is Insufficient Data', () => {
    const r = calculateReadiness({ issues: [] });
    expect(r.score).toBeNull();
    expect(r.status).toBe('Insufficient Data');
  });
});
