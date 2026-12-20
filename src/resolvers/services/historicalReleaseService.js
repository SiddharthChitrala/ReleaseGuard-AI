import { kvs } from '@forge/kvs';

const MAX_SNAPSHOTS = 50;

function validProjectKey(projectKey) {
  return typeof projectKey === 'string' &&
    /^[A-Z][A-Z0-9_]*$/.test(projectKey);
}

function validSnapshot(snapshot) {
  return snapshot &&
    typeof snapshot === 'object' &&
    validProjectKey(snapshot.projectKey) &&
    typeof snapshot.createdAt === 'string' &&
    !Number.isNaN(new Date(snapshot.createdAt).getTime()) &&
    Number.isFinite(snapshot.readinessScore) &&
    snapshot.readinessScore >= 0 &&
    snapshot.readinessScore <= 100;
}

function historyKey(projectKey) {
  return `releaseguard:history:${projectKey}`;
}

export async function saveReleaseSnapshot(snapshot) {
  if (!validSnapshot(snapshot)) {
    throw new Error('A valid release snapshot is required.');
  }

  const key = historyKey(snapshot.projectKey);
  const existing = await kvs.get(key);
  const history = (Array.isArray(existing) ? existing : [])
    .filter((item) => validSnapshot(item) &&
      item.projectKey === snapshot.projectKey);

  const alreadyExists = history.some((item) =>
    item.id && snapshot.id && item.id === snapshot.id
  );
  const updatedHistory = alreadyExists ? history : [...history, snapshot];

  const updated = updatedHistory
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
    .slice(-MAX_SNAPSHOTS);

  await kvs.set(key, updated);
  return snapshot;
}

export async function getReleaseHistory(projectKey) {
  if (!validProjectKey(projectKey)) {
    throw new Error('A valid Jira project key is required.');
  }

  const existing = await kvs.get(historyKey(projectKey));
  if (!Array.isArray(existing)) return [];

  return existing
    .filter((snapshot) => validSnapshot(snapshot) &&
      snapshot.projectKey === projectKey)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
    .slice(-MAX_SNAPSHOTS);
}
