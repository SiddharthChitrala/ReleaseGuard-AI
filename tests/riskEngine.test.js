import { describe, expect, test } from '@jest/globals';
import { analyseProjectRisks } from '../src/resolvers/engines/riskEngine.js';
import { analyseDependencies } from '../src/resolvers/engines/dependencyEngine.js';

// Jira stores ONE link but shows it on BOTH issues:
//   blocker  (P-1): { outwardIssue: P-2 }   "P-1 blocks P-2"
//   blocked  (P-2): { inwardIssue:  P-1 }   "P-2 is blocked by P-1"
const blocksType = { name: 'Blocks', outward: 'blocks', inward: 'is blocked by' };
const target = (key, statusName, resolutionName) => ({
  key,
  fields: {
    status: { name: statusName },
    resolution: resolutionName ? { name: resolutionName } : null,
  },
});

const issue = (key, status, links = [], extra = {}) => ({
  key, status, priority: 'Medium', issueType: 'Task',
  resolution: null, dueDate: null, links, ...extra,
});

const blockerWith = (blockedStatus = 'To Do') =>
  issue('P-1', 'In Progress', [
    { type: blocksType, outwardIssue: target('P-2', blockedStatus) },
  ]);
const blockedWith = (blockerStatus = 'In Progress', blockerResolution = null) =>
  issue('P-2', 'To Do', [
    { type: blocksType, inwardIssue: target('P-1', blockerStatus, blockerResolution) },
  ]);

const reasonsOf = (result, key) =>
  result.issues.find((i) => i.key === key).riskReasons;
const BLOCKED = 'Blocked by an unresolved dependency';

describe('riskEngine blocked detection', () => {
  test('the BLOCKER is not flagged as blocked', () => {
    const result = analyseProjectRisks([blockerWith(), blockedWith()]);
    expect(reasonsOf(result, 'P-1')).not.toContain(BLOCKED);
  });

  test('the BLOCKED issue is flagged while its blocker is unresolved', () => {
    const result = analyseProjectRisks([blockerWith(), blockedWith()]);
    expect(reasonsOf(result, 'P-2')).toContain(BLOCKED);
  });

  test('the blocked issue is not flagged once the blocker is done', () => {
    const result = analyseProjectRisks([
      blockerWith(), blockedWith('Done', 'Done'),
    ]);
    expect(reasonsOf(result, 'P-2')).not.toContain(BLOCKED);
  });

  test('non-blocking link types never flag an issue', () => {
    const relates = issue('P-3', 'To Do', [{
      type: { name: 'Relates', outward: 'relates to', inward: 'relates to' },
      inwardIssue: target('P-1', 'In Progress'),
    }]);
    expect(reasonsOf(analyseProjectRisks([relates]), 'P-3')).not.toContain(BLOCKED);
  });

  test('a link with no target never flags an issue', () => {
    const broken = issue('P-4', 'To Do', [{ type: blocksType }]);
    expect(reasonsOf(analyseProjectRisks([broken]), 'P-4')).not.toContain(BLOCKED);
  });

  test('agrees with dependencyEngine about which issues are blocked', () => {
    const issues = [blockerWith(), blockedWith()];
    const fromRisk = analyseProjectRisks(issues).issues
      .filter((i) => i.riskReasons.includes(BLOCKED)).map((i) => i.key);
    const fromDeps = analyseDependencies(issues).dependencies
      .filter((d) => d.unresolved).map((d) => d.blockedKey);
    expect(fromRisk.sort()).toEqual([...new Set(fromDeps)].sort());
  });
});

describe('riskEngine other rules', () => {
  test('unresolved highest-priority bug scores 35 and is Moderate', () => {
    const bug = issue('B-1', 'Open', [], { issueType: 'Bug', priority: 'Highest' });
    const [r] = analyseProjectRisks([bug]).issues;
    expect(r.riskScore).toBe(35);
    expect(r.riskLevel).toBe('Moderate');
  });

  test('a resolved bug has no risk', () => {
    const bug = issue('B-2', 'Done', [], {
      issueType: 'Bug', priority: 'Highest', resolution: 'Done',
    });
    expect(analyseProjectRisks([bug]).issues[0].riskScore).toBe(0);
  });

  test('past due date adds the overdue reason; future does not', () => {
    const past = issue('D-1', 'To Do', [], { dueDate: '2000-01-01' });
    const future = issue('D-2', 'To Do', [], { dueDate: '2999-01-01' });
    const r = analyseProjectRisks([past, future]);
    expect(reasonsOf(r, 'D-1')).toContain('Past its due date');
    expect(reasonsOf(r, 'D-2')).not.toContain('Past its due date');
  });
});
