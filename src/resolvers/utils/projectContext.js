// Reads the Jira project key from the context that FORGE supplies with every
// resolver call (request.context). Never read it from request.payload: the
// payload is sent by the browser, so a caller could put any project key in it
// and read data from a project they should not see.

const PROJECT_KEY_PATTERN = /^[A-Z][A-Z0-9_]*$/;

export function isValidProjectKey(projectKey) {
  return typeof projectKey === 'string' && PROJECT_KEY_PATTERN.test(projectKey);
}

export function getProjectKey(request) {
  const projectKey = request?.context?.extension?.project?.key;

  if (!isValidProjectKey(projectKey)) {
    throw new Error('A valid Jira project key is required.');
  }

  return projectKey;
}
