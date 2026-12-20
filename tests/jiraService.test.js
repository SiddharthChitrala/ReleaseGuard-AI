import { beforeEach, describe, expect, jest, test } from '@jest/globals';

const requestJira = jest.fn();
const asUser = jest.fn(() => ({ requestJira }));
const asApp = jest.fn(() => { throw new Error('asApp must never be used'); });

jest.unstable_mockModule('@forge/api', () => ({
  default: { asUser, asApp },
  route: (strings, ...values) =>
    strings.reduce((out, part, i) => out + part + (values[i] ?? ''), ''),
}));

const { getProjectIssues } = await import('../src/resolvers/services/jiraService.js');

const ok = (body) => ({ ok: true, status: 200, json: async () => body, text: async () => '' });
const raw = (key, extra = {}) => ({
  id: key, key,
  fields: {
    summary: `Summary ${key}`,
    status: { name: 'To Do', statusCategory: { key: 'new' } },
    issuetype: { name: 'Task' }, priority: { name: 'Medium' },
    ...extra,
  },
});

beforeEach(() => { jest.clearAllMocks(); });

describe('getProjectIssues', () => {
  test('rejects invalid project keys before calling Jira', async () => {
    for (const bad of [undefined, '', 'kan', 'KAN"; DROP', 123]) {
      await expect(getProjectIssues(bad)).rejects.toThrow('A valid Jira project key is required.');
    }
    expect(requestJira).not.toHaveBeenCalled();
  });

  test('runs as the viewing user, never as the app', async () => {
    requestJira.mockResolvedValueOnce(ok({ issues: [raw('KAN-1')] }));
    await getProjectIssues('KAN');
    expect(asUser).toHaveBeenCalled();
    expect(asApp).not.toHaveBeenCalled();
  });

  test('follows nextPageToken across pages and de-duplicates by key', async () => {
    requestJira
      .mockResolvedValueOnce(ok({ issues: [raw('KAN-1'), raw('KAN-2')], nextPageToken: 'a' }))
      .mockResolvedValueOnce(ok({ issues: [raw('KAN-2'), raw('KAN-3')], nextPageToken: 'b' }))
      .mockResolvedValueOnce(ok({ issues: [raw('KAN-4')] }));
    const issues = await getProjectIssues('KAN');
    expect(issues.map((i) => i.key)).toEqual(['KAN-1', 'KAN-2', 'KAN-3', 'KAN-4']);
    expect(requestJira).toHaveBeenCalledTimes(3);
    expect(JSON.parse(requestJira.mock.calls[1][1].body).nextPageToken).toBe('a');
  });

  test('throws on a repeated pagination token', async () => {
    requestJira
      .mockResolvedValueOnce(ok({ issues: [raw('KAN-1')], nextPageToken: 'same' }))
      .mockResolvedValueOnce(ok({ issues: [raw('KAN-2')], nextPageToken: 'same' }));
    await expect(getProjectIssues('KAN')).rejects.toThrow('repeated pagination token');
  });

  test('throws with the HTTP status when Jira returns an error', async () => {
    requestJira.mockResolvedValueOnce({
      ok: false, status: 403, text: async () => 'Forbidden', json: async () => ({}),
    });
    await expect(getProjectIssues('KAN')).rejects.toThrow('(403)');
  });

  test('normalises fields and keeps the status category', async () => {
    requestJira.mockResolvedValueOnce(ok({
      issues: [raw('KAN-1', {
        status: { name: 'Complete', statusCategory: { key: 'done' } },
        assignee: { displayName: 'Ada' }, duedate: '2030-01-01',
      })],
    }));
    const [issue] = await getProjectIssues('KAN');
    expect(issue).toMatchObject({
      key: 'KAN-1', status: 'Complete', statusCategory: 'done',
      assignee: 'Ada', dueDate: '2030-01-01', issueType: 'Task',
    });
  });

  test('uses ONE batched lookup for out-of-project links missing a category', async () => {
    const link = (key) => ({
      type: { name: 'Blocks' },
      inwardIssue: { key, fields: { status: { name: 'Open' } } },
    });
    requestJira
      .mockResolvedValueOnce(ok({
        issues: [raw('KAN-1', { issuelinks: [link('OTH-1'), link('OTH-2'), link('OTH-3')] })],
      }))
      .mockResolvedValueOnce(ok({
        issues: [
          { key: 'OTH-1', fields: { status: { name: 'Done', statusCategory: { key: 'done' } }, resolution: { name: 'Done' } } },
          { key: 'OTH-2', fields: { status: { name: 'Open', statusCategory: { key: 'new' } }, resolution: null } },
        ],
      }));
    const [issue] = await getProjectIssues('KAN');
    expect(requestJira).toHaveBeenCalledTimes(2); // 1 project search + 1 batch, not 3
    const batchBody = JSON.parse(requestJira.mock.calls[1][1].body);
    expect(batchBody.jql).toContain('"OTH-1"');
    expect(issue.links[0].inwardIssue.fields.status.statusCategory.key).toBe('done');
    expect(issue.links[1].inwardIssue.fields.status.statusCategory.key).toBe('new');
  });

  test('a failed link lookup is skipped, not fatal', async () => {
    requestJira
      .mockResolvedValueOnce(ok({
        issues: [raw('KAN-1', { issuelinks: [{ type: { name: 'Blocks' }, inwardIssue: { key: 'OTH-1', fields: { status: { name: 'Open' } } } }] })],
      }))
      .mockResolvedValueOnce({ ok: false, status: 500, text: async () => 'boom', json: async () => ({}) });
    const issues = await getProjectIssues('KAN');
    expect(issues).toHaveLength(1);
  });

  test('copies in-project link targets from the project issue (no lookup)', async () => {
    requestJira.mockResolvedValueOnce(ok({
      issues: [
        raw('KAN-1', { issuelinks: [{ type: { name: 'Blocks' }, outwardIssue: { key: 'KAN-2', fields: { status: { name: 'stale' } } } }] }),
        raw('KAN-2', { status: { name: 'Done', statusCategory: { key: 'done' } }, resolution: { name: 'Done' } }),
      ],
    }));
    const issues = await getProjectIssues('KAN');
    expect(requestJira).toHaveBeenCalledTimes(1);
    expect(issues[0].links[0].outwardIssue.fields.status.name).toBe('Done');
  });
});
