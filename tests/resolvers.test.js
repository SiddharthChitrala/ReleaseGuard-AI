import { beforeEach, describe, expect, jest, test } from '@jest/globals';

// ---- Mocks (must be registered BEFORE the resolver is imported) ----------
const getProjectIssues = jest.fn();
const kvsStore = new Map();
const kvs = {
  get: jest.fn(async (key) => kvsStore.get(key)),
  set: jest.fn(async (key, value) => { kvsStore.set(key, value); }),
};

jest.unstable_mockModule('../src/resolvers/services/jiraService.js', () => ({
  getProjectIssues,
}));
jest.unstable_mockModule('@forge/kvs', () => ({ kvs }));

const { handler } = await import('../src/resolvers/releaseguard-ai-project-page.js');

// ---- Helpers ---------------------------------------------------------------
const issuesFor = (key, statuses) => statuses.map((status, i) => ({
  key: `${key}-${i + 1}`, summary: `Issue ${i + 1}`, status,
  resolution: status === 'Done' ? 'Done' : null,
  priority: 'Medium', issueType: 'Task', assignee: 'A', dueDate: null, links: [],
}));

// Simulates what Forge sends: the project comes from `context`, never trusted
// from the client-supplied payload.
const call = (functionKey, { contextKey, payload = {} } = {}) => handler({
  call: { functionKey, payload },
  context: contextKey
    ? { extension: { project: { key: contextKey } } }
    : { extension: {} },
});

beforeEach(() => {
  kvsStore.clear();
  jest.clearAllMocks();
  getProjectIssues.mockImplementation(async (key) =>
    key === 'KAN' ? issuesFor('KAN', ['Done', 'To Do', 'To Do'])
      : key === 'SAM1' ? issuesFor('SAM1', ['Done'])
        : []);
});

describe('project key comes from Forge context, not the payload', () => {
  test('getProjectData uses the context project even if payload says otherwise', async () => {
    const result = await call('getProjectData', {
      contextKey: 'KAN', payload: { projectKey: 'SAM1' },
    });
    expect(getProjectIssues).toHaveBeenCalledWith('KAN');
    expect(result.projectKey).toBe('KAN');
    expect(result.totalIssues).toBe(3);
  });

  test('a payload-only project key (no context) is rejected', async () => {
    await expect(call('getProjectData', { payload: { projectKey: 'KAN' } }))
      .rejects.toThrow('A valid Jira project key is required.');
    expect(getProjectIssues).not.toHaveBeenCalled();
  });

  test('an invalid context key is rejected', async () => {
    await expect(call('getProjectData', { contextKey: 'kan"; DROP' }))
      .rejects.toThrow('A valid Jira project key is required.');
  });

  test.each(['generateReleaseReport', 'saveReleaseSnapshot', 'getReleaseHistory'])(
    '%s also rejects a missing context key', async (fn) => {
      await expect(call(fn, { payload: { projectKey: 'KAN' } }))
        .rejects.toThrow('A valid Jira project key is required.');
    });
});

describe('saveReleaseSnapshot', () => {
  test('ignores a forged analysis in the payload and recomputes server-side', async () => {
    const forged = {
      projectKey: 'KAN', totalIssues: 999, unresolvedIssues: 0,
      readiness: { score: 100, status: 'Ready', releaseDecision: 'Ready for review' },
    };
    const { snapshot } = await call('saveReleaseSnapshot', {
      contextKey: 'KAN', payload: { projectKey: 'KAN', analysis: forged },
    });
    expect(snapshot.readinessScore).not.toBe(100);
    expect(snapshot.totalIssues).toBe(3);
    expect(snapshot.unresolvedIssues).toBe(2);
  });

  test('stores the snapshot under the context project only', async () => {
    await call('saveReleaseSnapshot', { contextKey: 'KAN' });
    expect(kvsStore.has('releaseguard:history:KAN')).toBe(true);
    expect(kvsStore.has('releaseguard:history:SAM1')).toBe(false);
  });
});

describe('KAN and SAM1 stay independent', () => {
  test('history saved for KAN never appears for SAM1', async () => {
    await call('saveReleaseSnapshot', { contextKey: 'KAN' });
    const kan = await call('getReleaseHistory', { contextKey: 'KAN' });
    const sam = await call('getReleaseHistory', { contextKey: 'SAM1' });
    expect(kan.snapshots).toHaveLength(1);
    expect(sam.snapshots).toHaveLength(0);
  });

  test('each project reports its own issue counts', async () => {
    const kan = await call('getProjectData', { contextKey: 'KAN' });
    const sam = await call('getProjectData', { contextKey: 'SAM1' });
    expect(kan.totalIssues).toBe(3);
    expect(sam.totalIssues).toBe(1);
  });
});

describe('generateReleaseReport', () => {
  test('returns a real PDF for the context project', async () => {
    const report = await call('generateReleaseReport', { contextKey: 'SAM1' });
    expect(report.fileName).toBe('ReleaseGuard-AI-SAM1-Report.pdf');
    expect(Buffer.from(report.base64, 'base64').toString('latin1', 0, 5)).toBe('%PDF-');
  });
});
