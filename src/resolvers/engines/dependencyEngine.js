import { isResolved } from '../utils/issueState.js';

function getLinkedIssue(link, direction) {
  if (direction === 'outward') {
    return link.outwardIssue || null;
  }

  return link.inwardIssue || null;
}

export function analyseDependencies(issues) {
  const dependencies = [];
  const seen = new Set();

  for (const issue of issues || []) {
    for (const link of issue.links || []) {
      const type = link.type || {};

      const outward = String(type.outward || '').toLowerCase();
      const inward = String(type.inward || '').toLowerCase();

      let blocker;
      let blocked;

      const outwardTarget = getLinkedIssue(link, 'outward');
      const inwardTarget = getLinkedIssue(link, 'inward');

      if (outward === 'blocks' && outwardTarget) {
        const target = outwardTarget;

        blocker = issue;
        blocked = target;
      } else if (inward === 'is blocked by' && inwardTarget) {
        const target = inwardTarget;
        if (!target) continue;

        blocker = target;
        blocked = issue;
      } else {
        continue;
      }

      const blockerKey = blocker.key;
      const blockedKey = blocked.key;

      if (!blockerKey || !blockedKey) continue;

      const identity = `${blockerKey}->${blockedKey}`;

      if (seen.has(identity)) continue;
      seen.add(identity);

      const blockerResolved = isResolved(blocker);

      dependencies.push({
        blockerKey,
        blockedKey,
        relationship: 'blocks',
        blockerStatus:
          blocker.status ||
          blocker.fields?.status?.name ||
          'Unknown',
        blockedStatus:
          blocked.status ||
          blocked.fields?.status?.name ||
          'Unknown',
        blockerResolved,
        unresolved: !blockerResolved,
      });
    }
  }

  return {
    dependencies,
    totalDependencies: dependencies.length,
    unresolvedDependencies: dependencies.filter(
      (dependency) => dependency.unresolved
    ).length,
  };
}
