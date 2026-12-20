import { isResolved } from '../utils/issueState.js';

function finiteNumber(value) {
  if (
    value === null ||
    value === undefined ||
    value === '' ||
    typeof value === 'boolean'
  ) {
    return null;
  }

  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function validSnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== 'object') return false;
  if (!String(snapshot.projectKey || '').trim()) return false;
  if (!snapshot.createdAt || Number.isNaN(new Date(snapshot.createdAt).getTime())) {
    return false;
  }

  return finiteNumber(snapshot.readinessScore) !== null;
}

export function analyseReleaseHistory(snapshots, projectKey = null) {
  const history = (Array.isArray(snapshots) ? snapshots : [])
    .filter(validSnapshot)
    .filter((snapshot) =>
      !projectKey ||
      String(snapshot.projectKey).trim().toUpperCase() ===
        String(projectKey).trim().toUpperCase()
    )
    .slice()
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

  if (!history.length) {
    return {
      snapshots: [],
      trend: 'Insufficient Data',
      readinessChange: null,
      unresolvedChange: null,
    };
  }

  const latest = history[history.length - 1];
  const previous = history.length > 1 ? history[history.length - 2] : null;
  const latestReadiness = finiteNumber(latest.readinessScore);
  const previousReadiness = previous
    ? finiteNumber(previous.readinessScore)
    : null;
  const readinessChange =
    latestReadiness !== null && previousReadiness !== null
      ? latestReadiness - previousReadiness
      : null;

  const latestUnresolved = finiteNumber(latest.unresolvedIssues);
  const previousUnresolved = previous
    ? finiteNumber(previous.unresolvedIssues)
    : null;
  const unresolvedChange =
    latestUnresolved !== null && previousUnresolved !== null
      ? latestUnresolved - previousUnresolved
      : null;

  let trend = 'Insufficient Data';
  if (readinessChange !== null) {
    if (readinessChange > 0) trend = 'Improving';
    if (readinessChange < 0) trend = 'Declining';
    if (readinessChange === 0) trend = 'Stable';
  }

  return {
    snapshots: history,
    trend,
    readinessChange,
    unresolvedChange,
  };
}

export function buildReleaseSnapshot(data) {
  if (!data || typeof data !== 'object') {
    throw new Error('Valid dashboard analysis is required.');
  }

  const projectKey = String(data.projectKey || '').trim().toUpperCase();
  if (!projectKey) {
    throw new Error('A Jira project key is required.');
  }

  const readinessScore = finiteNumber(data.readiness?.score);
  if (readinessScore === null) {
    throw new Error('A readiness score is required to save a snapshot.');
  }
  if (readinessScore < 0 || readinessScore > 100) {
    throw new Error('The readiness score must be between 0 and 100.');
  }

  const issues = Array.isArray(data.issues) ? data.issues : [];
  const unresolvedIssues = finiteNumber(data.unresolvedIssues) ??
    issues.filter((issue) => !isResolved(issue)).length;

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    projectKey,
    createdAt: new Date().toISOString(),
    readinessScore,
    readinessStatus: data.readiness?.status || 'Insufficient Data',
    releaseDecision:
      data.readiness?.releaseDecision || 'Insufficient Data',
    totalIssues: finiteNumber(data.totalIssues) ?? issues.length,
    unresolvedIssues,
    criticalIssues: finiteNumber(data.criticalIssues) ?? 0,
    highIssues: finiteNumber(data.highIssues) ?? 0,
    moderateIssues: finiteNumber(data.moderateIssues) ?? 0,
    lowIssues: finiteNumber(data.lowIssues) ?? 0,
    blockedIssues:
      finiteNumber(data.dependencies?.unresolvedDependencies) ?? 0,
  };
}
