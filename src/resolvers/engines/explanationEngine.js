import { isResolved } from '../utils/issueState.js';

function safeArray(value) {
  return Array.isArray(value) ? value : [];
}

function uniqueKeys(issues) {
  return [...new Set(safeArray(issues).map((issue) => issue.key).filter(Boolean))];
}

export function buildExplanation(data) {
  if (!data || typeof data !== 'object') {
    throw new Error('Valid dashboard analysis is required.');
  }

  const issues = safeArray(data.issues);
  const unresolved = issues.filter((issue) => !isResolved(issue));
  const critical = issues.filter((issue) => issue.riskLevel === 'Critical');
  const high = issues.filter((issue) => issue.riskLevel === 'High');
  const readiness = data.readiness || {};
  const dependencies = data.dependencies?.dependencies || [];
  const unresolvedDependencies = dependencies.filter(
    (dependency) => dependency.unresolved
  );
  const recommendations = safeArray(data.recommendations);
  const history = safeArray(data.history);

  const unresolvedKeys = uniqueKeys(unresolved);
  const criticalKeys = uniqueKeys(critical);
  const highKeys = uniqueKeys(high);

  let readinessNarrative;
  if (issues.length === 0) {
    readinessNarrative =
      'No Jira issues were found, so ReleaseGuard AI has insufficient evidence to evaluate release readiness.';
  } else if (readiness.score === null || readiness.score === undefined) {
    readinessNarrative =
      'Readiness could not be calculated because sufficient project analysis data is unavailable.';
  } else {
    readinessNarrative =
      `Readiness is ${readiness.score}/100 (${readiness.status || 'Unknown'}). ` +
      `${unresolved.length} of ${issues.length} issues remain unresolved` +
      (unresolvedKeys.length > 0 ? `: ${unresolvedKeys.join(', ')}` : '') +
      '.';
  }

  const riskEvidence = [
    {
      level: 'Critical',
      count: critical.length,
      issueKeys: criticalKeys,
    },
    {
      level: 'High',
      count: high.length,
      issueKeys: highKeys,
    },
  ];

  const dependencyEvidence = unresolvedDependencies.map((dependency) => ({
    blockerKey: dependency.blockerKey,
    blockedKey: dependency.blockedKey,
    blockerStatus: dependency.blockerStatus || 'Unknown',
    text:
      `${dependency.blockerKey || 'Unknown blocker'} is blocking ` +
      `${dependency.blockedKey || 'an unknown issue'} and is ` +
      `${dependency.blockerStatus || 'Unknown'}.`,
  }));

  let historicalNarrative =
    'No historical release snapshots are available for comparison.';
  if (history.length === 1) {
    historicalNarrative =
      'One historical snapshot is available; at least two snapshots are needed to calculate a trend.';
  } else if (history.length > 1) {
    const latest = history[history.length - 1];
    const previous = history[history.length - 2];
    if (
      Number.isFinite(Number(latest.readinessScore)) &&
      Number.isFinite(Number(previous.readinessScore))
    ) {
      const change = Number(latest.readinessScore) -
        Number(previous.readinessScore);
      historicalNarrative =
        `The latest readiness score ${change >= 0 ? 'increased' : 'decreased'} ` +
        `by ${Math.abs(change)} points compared with the previous snapshot ` +
        `(${previous.readinessScore} to ${latest.readinessScore}).`;
    }
  }

  const actionPlan = recommendations.map((recommendation) => ({
    priority: recommendation.priority || 'Low',
    title: recommendation.title || 'Recommendation',
    description: recommendation.description || '',
    issueKeys: uniqueKeys(
      (recommendation.issueKeys || []).map((key) => ({ key }))
    ),
  }));

  return {
    readinessNarrative,
    riskEvidence,
    dependencyEvidence,
    historicalNarrative,
    actionPlan,
    modelExplanation:
      'Predictive ML is not yet integrated. This explanation is based only on deterministic Jira-derived risk and readiness calculations.',
  };
}
