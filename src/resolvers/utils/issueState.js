// ONE definition of "is this issue resolved?" used by every engine.
//
// Before this file existed, seven modules each had their own copy that only
// recognised the status NAMES done/closed/resolved, so workflows that use
// "Complete", "Released" or "Cancelled" were reported as unresolved.
//
// Jira gives every status a "status category" (To Do / In Progress / Done),
// which is the reliable signal, so we use that first and fall back to names
// only when the category is missing.

const DONE_STATUS_NAMES = ['done', 'closed', 'resolved'];

// Accepts either our normalised issue shape
//   { status: 'Done', statusCategory: 'done', resolution: 'Done' }
// or a raw Jira link target
//   { key, fields: { status: { name, statusCategory: { key } }, resolution: { name } } }
export function isResolved(issue) {
  if (!issue || typeof issue !== 'object') return false;

  const fields = issue.fields || {};

  const resolution = issue.resolution || fields.resolution?.name || null;
  if (resolution) return true;

  const category = String(
    issue.statusCategory || fields.status?.statusCategory?.key || ''
  ).toLowerCase();
  if (category) return category === 'done';

  const statusName = String(
    (typeof issue.status === 'string' ? issue.status : issue.status?.name) ||
      fields.status?.name ||
      ''
  ).toLowerCase();

  return DONE_STATUS_NAMES.includes(statusName);
}

export function isUnresolved(issue) {
  return !isResolved(issue);
}
