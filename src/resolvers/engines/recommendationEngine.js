import { isResolved } from '../utils/issueState.js';

function createRecommendation(priority, title, description, issueKeys) {
  return {
    priority,
    title,
    description,
    issueKeys: [...new Set(issueKeys)],
  };
}

export function generateRecommendations(analysis, readiness) {
  const issues = analysis.issues || [];
  const recommendations = [];

  const critical = issues.filter(
    (issue) => issue.riskLevel === 'Critical'
  );

  const high = issues.filter(
    (issue) => issue.riskLevel === 'High'
  );

  const overdue = issues.filter((issue) =>
    (issue.riskReasons || []).includes('Past its due date')
  );

  const unresolved = issues.filter((issue) => !isResolved(issue));

  if (critical.length > 0) {
    recommendations.push(createRecommendation(
      'Critical',
      'Resolve critical release risks',
      'Critical-risk issues must be investigated and resolved before release approval.',
      critical.map((issue) => issue.key)
    ));
  }

  if (high.length > 0) {
    recommendations.push(createRecommendation(
      'High',
      'Address high-risk issues',
      'Review these high-risk issues, assign owners and agree on corrective actions.',
      high.map((issue) => issue.key)
    ));
  }

  if (overdue.length > 0) {
    recommendations.push(createRecommendation(
      'High',
      'Review overdue work',
      'These unresolved issues have passed their due dates. Confirm revised delivery dates or escalate them.',
      overdue.map((issue) => issue.key)
    ));
  }

  if (unresolved.length > 0) {
    recommendations.push(createRecommendation(
      'Medium',
      'Review outstanding project work',
      'Confirm that unfinished work is required for this release. Complete, defer or explicitly accept the remaining work.',
      unresolved.map((issue) => issue.key)
    ));
  }

  if (recommendations.length === 0) {
    recommendations.push(createRecommendation(
      'Low',
      'Continue release monitoring',
      'No unresolved issues or elevated risks were identified by the current analysis. Continue monitoring changes before release.',
      []
    ));
  }

  if (readiness && readiness.score !== null && readiness.score < 75) {
    recommendations.push(createRecommendation(
      'High',
      'Review the release decision',
      `Current readiness is ${readiness.score}/100 (${readiness.status}). Review outstanding work and risk factors before approving release.`,
      unresolved.map((issue) => issue.key)
    ));
  }

  return recommendations;
}
