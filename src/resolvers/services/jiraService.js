// Requests run AS THE VIEWING USER (asUser), so Jira enforces that user's own
// project permissions. asApp() would bypass them.
import api, { route } from '@forge/api';

const PAGE_SIZE = 100;
const MAX_PAGES = 100;
// Linked issues from other projects are looked up in batches, never one by one.
const LINK_LOOKUP_BATCH_SIZE = 50;

const PROJECT_KEY_PATTERN = /^[A-Z][A-Z0-9_]*$/;
const ISSUE_KEY_PATTERN = /^[A-Z][A-Z0-9_]*-\d+$/;

const ISSUE_FIELDS = [
  'summary',
  'status',
  'priority',
  'issuetype',
  'assignee',
  'duedate',
  'issuelinks',
  'created',
  'resolution',
  'labels',
  'components',
];

function normaliseIssue(issue) {
  const fields = issue.fields || {};

  return {
    id: issue.id,
    key: issue.key,
    summary: fields.summary || '',
    status: fields.status?.name || 'Unknown',
    statusCategory: fields.status?.statusCategory?.key || null,
    priority: fields.priority?.name || 'Unprioritized',
    issueType: fields.issuetype?.name || 'Unknown',
    assignee: fields.assignee?.displayName || 'Unassigned',
    dueDate: fields.duedate || null,
    resolution: fields.resolution?.name || null,
    created: fields.created || null,
    labels: fields.labels || [],
    components: (fields.components || []).map((component) => ({
      id: component.id,
      name: component.name,
    })),
    links: fields.issuelinks || [],
  };
}

// POSTs one JQL search and returns Jira's JSON body.
async function searchJql(body) {
  const response = await api.asUser().requestJira(route`/rest/api/3/search/jql`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Jira issue search failed (${response.status}): ${errorBody}`);
  }

  return response.json();
}

// A link target that came from a project issue is copied from that issue.
function copyProjectTarget(target, projectIssues) {
  const projectIssue = projectIssues.get(target.key);
  target.fields = target.fields || {};
  target.fields.status = {
    name: projectIssue.status,
    statusCategory: projectIssue.statusCategory
      ? { key: projectIssue.statusCategory }
      : undefined,
  };
  target.fields.resolution = projectIssue.resolution
    ? { name: projectIssue.resolution }
    : null;
}

// Jira normally includes status + category on linked issues already. Only
// targets that are missing a status category need an extra lookup, and those
// are fetched with ONE search per batch of keys (not one request per issue).
async function hydrateLinkedIssueTargets(projectIssues) {
  const needLookup = new Map();

  for (const issue of projectIssues.values()) {
    for (const link of issue.links || []) {
      for (const side of ['outwardIssue', 'inwardIssue']) {
        const target = link[side];
        if (!target?.key) continue;

        if (projectIssues.has(target.key)) {
          copyProjectTarget(target, projectIssues);
        } else if (
          !target.fields?.status?.statusCategory &&
          ISSUE_KEY_PATTERN.test(target.key)
        ) {
          if (!needLookup.has(target.key)) needLookup.set(target.key, []);
          needLookup.get(target.key).push(target);
        }
      }
    }
  }

  const keys = [...needLookup.keys()];
  for (let i = 0; i < keys.length; i += LINK_LOOKUP_BATCH_SIZE) {
    const batch = keys.slice(i, i + LINK_LOOKUP_BATCH_SIZE);

    try {
      const data = await searchJql({
        jql: `key in (${batch.map((key) => `"${key}"`).join(', ')})`,
        maxResults: LINK_LOOKUP_BATCH_SIZE,
        fields: ['status', 'resolution'],
      });

      for (const found of data.issues || []) {
        for (const target of needLookup.get(found.key) || []) {
          target.fields = target.fields || {};
          target.fields.status = found.fields?.status || target.fields.status;
          target.fields.resolution = found.fields?.resolution ?? null;
        }
      }
    } catch (error) {
      // Linked issues the viewer cannot see (or a failed lookup) are skipped;
      // the analysis continues with the information Jira already returned.
      console.warn(`Unable to look up linked issues: ${error.message}`);
    }
  }
}

export async function getProjectIssues(projectKey) {
  if (typeof projectKey !== 'string' || !PROJECT_KEY_PATTERN.test(projectKey)) {
    throw new Error('A valid Jira project key is required.');
  }

  const allIssues = new Map();
  const usedTokens = new Set();

  let nextPageToken = null;
  let pageCount = 0;

  do {
    pageCount += 1;

    if (pageCount > MAX_PAGES) {
      throw new Error(`Jira search exceeded the safety limit of ${MAX_PAGES} pages.`);
    }

    const body = {
      jql: `project = "${projectKey}" ORDER BY priority DESC, created DESC`,
      maxResults: PAGE_SIZE,
      fields: ISSUE_FIELDS,
    };
    if (nextPageToken) body.nextPageToken = nextPageToken;

    const data = await searchJql(body);

    for (const issue of data.issues || []) {
      if (issue?.key) allIssues.set(issue.key, normaliseIssue(issue));
    }

    const returnedToken = data.nextPageToken || null;

    if (returnedToken && usedTokens.has(returnedToken)) {
      throw new Error('Jira returned a repeated pagination token.');
    }
    if (returnedToken) usedTokens.add(returnedToken);

    nextPageToken = returnedToken;
  } while (nextPageToken);

  await hydrateLinkedIssueTargets(allIssues);

  return Array.from(allIssues.values());
}
