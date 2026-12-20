import { beforeEach, describe, expect, jest, test } from '@jest/globals';

const store = new Map();
const kvs = {
  get: jest.fn(async (k) => store.get(k)),
  set: jest.fn(async (k, v) => { store.set(k, v); }),
};
jest.unstable_mockModule('@forge/kvs', () => ({ kvs }));

const { getReleaseHistory, saveReleaseSnapshot } =
  await import('../src/resolvers/services/historicalReleaseService.js');

const snap = (projectKey, n, extra = {}) => ({
  id: `${projectKey}-${n}`, projectKey,
  createdAt: new Date(Date.UTC(2026, 0, 1, 0, n)).toISOString(),
  readinessScore: 50 + (n % 40), ...extra,
});

beforeEach(() => { store.clear(); jest.clearAllMocks(); });

describe('historicalReleaseService', () => {
  test('saves and returns a snapshot', async () => {
    await saveReleaseSnapshot(snap('KAN', 1));
    expect(await getReleaseHistory('KAN')).toHaveLength(1);
  });

  test('does not store the same snapshot id twice', async () => {
    await saveReleaseSnapshot(snap('KAN', 1));
    await saveReleaseSnapshot(snap('KAN', 1));
    expect(await getReleaseHistory('KAN')).toHaveLength(1);
  });

  test('keeps snapshots in date order', async () => {
    await saveReleaseSnapshot(snap('KAN', 5));
    await saveReleaseSnapshot(snap('KAN', 2));
    const ids = (await getReleaseHistory('KAN')).map((s) => s.id);
    expect(ids).toEqual(['KAN-2', 'KAN-5']);
  });

  test('keeps only the most recent 50', async () => {
    for (let n = 1; n <= 55; n += 1) await saveReleaseSnapshot(snap('KAN', n));
    const history = await getReleaseHistory('KAN');
    expect(history).toHaveLength(50);
    expect(history[0].id).toBe('KAN-6');
  });

  test('rejects invalid snapshots', async () => {
    await expect(saveReleaseSnapshot(null)).rejects.toThrow('valid release snapshot');
    await expect(saveReleaseSnapshot(snap('kan', 1))).rejects.toThrow('valid release snapshot');
    await expect(saveReleaseSnapshot(snap('KAN', 1, { readinessScore: 101 }))).rejects.toThrow();
    await expect(saveReleaseSnapshot(snap('KAN', 1, { createdAt: 'nope' }))).rejects.toThrow();
  });

  test('projects are stored separately', async () => {
    await saveReleaseSnapshot(snap('KAN', 1));
    await saveReleaseSnapshot(snap('SAM1', 2));
    expect((await getReleaseHistory('KAN')).map((s) => s.projectKey)).toEqual(['KAN']);
    expect((await getReleaseHistory('SAM1')).map((s) => s.projectKey)).toEqual(['SAM1']);
  });

  test('corrupt stored data is filtered out and bad keys are rejected', async () => {
    store.set('releaseguard:history:KAN', [null, { projectKey: 'KAN' }, snap('KAN', 1), snap('OTH', 2)]);
    expect(await getReleaseHistory('KAN')).toHaveLength(1);
    store.set('releaseguard:history:ABC', 'not-an-array');
    expect(await getReleaseHistory('ABC')).toEqual([]);
    await expect(getReleaseHistory('bad key')).rejects.toThrow('valid Jira project key');
  });
});
