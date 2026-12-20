import { isResolved } from '../utils/issueState.js';

function safeArray(value) {
  return Array.isArray(value) ? value : [];
}

function getIssueStatus(issue) {
  return issue.status || 'Unknown';
}

function buildIssueSummary(issue) {
  return {
    key: issue.key || 'UNKNOWN',
    summary: issue.summary || 'No summary provided',
    status: getIssueStatus(issue),
    priority: issue.priority || 'Unprioritized',
    assignee: issue.assignee || 'Unassigned',
    riskScore: Number(issue.riskScore) || 0,
    riskLevel: issue.riskLevel || 'Unknown',
    riskReasons: safeArray(issue.riskReasons),
    resolved: isResolved(issue),
    dueDate: issue.dueDate || null,
  };
}

export function buildReleaseReport(data) {
  if (!data || typeof data !== 'object') {
    throw new Error('Valid dashboard analysis is required.');
  }

  // Dashboard responses currently spread the risk analysis at the top level.
  // Supporting data.analysis as well keeps the builder compatible with a
  // structured report payload if that shape is adopted later.
  const issues = safeArray(data.analysis?.issues || data.issues);
  const recommendations = safeArray(data.recommendations);
  const dependencyItems = safeArray(
    data.dependencies?.dependencies || data.dependencies?.items
  );

  const readiness = data.readiness || {};

  const issueSummaries = issues.map(buildIssueSummary);

  const unresolvedIssues = issueSummaries.filter(
    (issue) => !issue.resolved
  );

  const criticalIssues = issueSummaries.filter(
    (issue) => issue.riskLevel === 'Critical'
  );

  const highRiskIssues = issueSummaries.filter(
    (issue) => issue.riskLevel === 'High'
  );

  const unresolvedDependencies = dependencyItems.filter(
    (dependency) => dependency.unresolved
  );

  const readinessScore =
    Number.isFinite(readiness.score) ? readiness.score : null;

  return {
    reportVersion: '1.0',
    projectKey: data.projectKey || 'UNKNOWN',
    generatedAt: new Date().toISOString(),
    // When the underlying Jira data was analysed (falls back to now).
    analysedAt: data.fetchedAt || new Date().toISOString(),

    executiveSummary: {
      totalIssues: issueSummaries.length,
      unresolvedIssues: unresolvedIssues.length,
      resolvedIssues:
        issueSummaries.length - unresolvedIssues.length,
      criticalIssues: criticalIssues.length,
      highRiskIssues: highRiskIssues.length,
      readinessScore,
      readinessStatus: readiness.status || 'Insufficient Data',
      releaseDecision:
        readiness.releaseDecision || 'Insufficient Data',
      explanation:
        readiness.explanation || 'No readiness explanation available.',
    },

    issues: issueSummaries,

    riskOverview: {
      critical: criticalIssues,
      high: highRiskIssues,
      unresolved: unresolvedIssues,
    },

    dependencies: {
      total: dependencyItems.length,
      unresolved: unresolvedDependencies.length,
      items: dependencyItems,
    },

    recommendations: recommendations.map((item) => ({
      priority: item.priority || 'Low',
      title: item.title || 'Recommendation',
      description: item.description || '',
      issueKeys: safeArray(item.issueKeys),
    })),

    disclaimer:
      'Readiness and risk values are heuristic estimates, not guarantees of release success.',
  };
}
