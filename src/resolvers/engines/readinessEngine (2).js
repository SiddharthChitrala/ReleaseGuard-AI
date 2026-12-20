export function calculateReadiness(analysis) {
  const issues = analysis.issues || [];
  const totalIssues = issues.length;

  if (totalIssues === 0) {
    return {
      score: null,
      status: 'Insufficient Data',
      releaseDecision: 'Insufficient Data',
      explanation: 'No Jira issues were found. Readiness cannot be evaluated.',
      factors: [],
    };
  }

  const unresolvedIssues = issues.filter((issue) => {
    const status = String(issue.status).toLowerCase();

    return !issue.resolution &&
      !['done', 'closed', 'resolved'].includes(status);
  });

  const averageRisk = issues.reduce(
    (sum, issue) => sum + issue.riskScore,
    0
  ) / totalIssues;

  const unresolvedRate = unresolvedIssues.length / totalIssues;
  const criticalRate = issues.filter(
    (issue) => issue.riskLevel === 'Critical'
  ).length / totalIssues;

  const highRate = issues.filter(
    (issue) => issue.riskLevel === 'High'
  ).length / totalIssues;

  const riskPenalty = averageRisk * 0.4;
  const unfinishedWorkPenalty = unresolvedRate * 30;
  // Critical issues must always cost MORE than high-risk issues. (They were
  // previously weighted 15 vs 25, so readiness rose by ~10 points when an
  // issue crossed from High to Critical.) The tests in
  // tests/readinessEngine.test.js enforce that readiness never increases
  // as risk increases.
  const criticalPenalty = criticalRate * 30;
  const highPenalty = highRate * 15;

  const totalPenalty =
    riskPenalty +
    unfinishedWorkPenalty +
    criticalPenalty +
    highPenalty;

  const score = Math.max(0, Math.min(100, Math.round(100 - totalPenalty)));

  let status;
  let releaseDecision;

  if (score >= 90) {
    status = 'Ready';
    releaseDecision = 'Ready for review';
  } else if (score >= 75) {
    status = 'Mostly Ready';
    releaseDecision = 'Review outstanding work';
  } else if (score >= 50) {
    status = 'At Risk';
    releaseDecision = 'Release requires risk review';
  } else {
    status = 'Not Ready';
    releaseDecision = 'Release not recommended';
  }

  const factors = [
    `${unresolvedIssues.length} of ${totalIssues} issues remain unresolved`,
    `Average issue risk is ${averageRisk.toFixed(1)}`,
    `${analysis.criticalIssues || 0} critical-risk issues`,
    `${analysis.highIssues || 0} high-risk issues`,
  ];

  return {
    score,
    status,
    releaseDecision,
    explanation:
      `Readiness considers average issue risk, unresolved work, ` +
      `critical risks and high risks. ${unresolvedIssues.length} ` +
      `of ${totalIssues} issues remain unresolved.`,
    factors,
  };
}
