const WEIGHTS = {
  criticalBug: 30,
  highPriorityBug: 20,
  blocked: 20,
  overdue: 15,
  unresolvedWork: 5,
};

function isResolved(issue) {
  return Boolean(issue.resolution) ||
    ['done', 'closed', 'resolved'].includes(
      String(issue.status).toLowerCase()
    );
}

function isBug(issue) {
  return String(issue.issueType).toLowerCase() === 'bug';
}

function isOverdue(issue) {
  if (!issue.dueDate || isResolved(issue)) return false;

  const due = new Date(`${issue.dueDate}T23:59:59`);
  return !Number.isNaN(due.getTime()) && due < new Date();
}

function isBlocked(issue) {
  return (issue.links || []).some((link) => {
    const type = String(link.type?.name || '').toLowerCase();

    if (!type.includes('block')) return false;

    // Jira stores one "Blocks" link and shows it on BOTH issues:
    //   - on the blocked issue, the blocker is in link.inwardIssue
    //     ("is blocked by")
    //   - on the blocker, the blocked issue is in link.outwardIssue
    //     ("blocks")
    // Only the inward side means THIS issue is blocked. Using the outward
    // side would wrongly penalise the blocker for blocking someone else.
    const blocker = link.inwardIssue;
    if (!blocker) return false;

    const blockerStatus = blocker.fields?.status?.name || '';
    const blockerResolution = blocker.fields?.resolution?.name || '';

    return !isResolved({
      status: blockerStatus,
      resolution: blockerResolution,
    });
  });
}

function analyseIssue(issue) {
  const reasons = [];
  let score = 0;

  const unresolved = !isResolved(issue);
  const priority = String(issue.priority).toLowerCase();

  if (unresolved) {
    score += WEIGHTS.unresolvedWork;
    reasons.push('Work remains unresolved');
  }

  if (unresolved && isBug(issue) && priority === 'highest') {
    score += WEIGHTS.criticalBug;
    reasons.push('Unresolved highest-priority bug');
  } else if (unresolved && isBug(issue) && priority === 'high') {
    score += WEIGHTS.highPriorityBug;
    reasons.push('Unresolved high-priority bug');
  }

  if (unresolved && isBlocked(issue)) {
    score += WEIGHTS.blocked;
    reasons.push('Blocked by an unresolved dependency');
  }

  if (isOverdue(issue)) {
    score += WEIGHTS.overdue;
    reasons.push('Past its due date');
  }

  return {
    ...issue,
    riskScore: Math.min(score, 100),
    riskLevel:
      score >= 70 ? 'Critical' :
      score >= 40 ? 'High' :
      score >= 20 ? 'Moderate' : 'Low',
    riskReasons: reasons,
  };
}

export function analyseProjectRisks(issues) {
  const analysedIssues = issues.map(analyseIssue);

  return {
    issues: analysedIssues.sort((a, b) => b.riskScore - a.riskScore),
    highRiskIssues: analysedIssues.filter((issue) => issue.riskScore >= 40),
    totalIssues: analysedIssues.length,
    unresolvedIssues: analysedIssues.filter(
      (issue) => !isResolved(issue)
    ).length,
    criticalIssues: analysedIssues.filter(
      (issue) => issue.riskLevel === 'Critical'
    ).length,
    highIssues: analysedIssues.filter(
      (issue) => issue.riskLevel === 'High'
    ).length,
    moderateIssues: analysedIssues.filter(
      (issue) => issue.riskLevel === 'Moderate'
    ).length,
    lowIssues: analysedIssues.filter(
      (issue) => issue.riskLevel === 'Low'
    ).length,
  };
}
