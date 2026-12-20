import resolverModule from '@forge/resolver';
import { analyseProject } from './services/analysisService.js';
import { generateReleaseReport } from './services/reportService.js';
import {
  getReleaseHistory,
  saveReleaseSnapshot,
} from './services/historicalReleaseService.js';
import {
  analyseReleaseHistory,
  buildReleaseSnapshot,
} from './engines/historicalAnalyticsEngine.js';
import { createExplanation } from './services/explanationService.js';
import { getProjectKey } from './utils/projectContext.js';

const Resolver = resolverModule.default || resolverModule;
const resolver = new Resolver();

// SECURITY: every resolver takes the project from Forge's request.context
// (see utils/projectContext.js) and ignores request.payload entirely. The
// browser can therefore not ask for a different project's data, and cannot
// supply its own "analysis" to be stored as history.

resolver.define('getProjectData', async (request) => {
  const projectKey = getProjectKey(request);
  const dashboardData = await analyseProject(projectKey);

  // History is optional: if it cannot be read, the dashboard still loads.
  let historyAnalysis = analyseReleaseHistory([]);
  try {
    historyAnalysis = analyseReleaseHistory(
      await getReleaseHistory(projectKey),
      projectKey
    );
  } catch (error) {
    console.warn(`Historical release data was unavailable: ${error.message}`);
  }
  const history = historyAnalysis.snapshots;

  return {
    ...dashboardData,
    history,
    historyAnalysis,
    explanation: createExplanation({ ...dashboardData, history }),
  };
});

resolver.define('generateReleaseReport', async (request) => {
  const projectKey = getProjectKey(request);
  return generateReleaseReport(await analyseProject(projectKey));
});

resolver.define('saveReleaseSnapshot', async (request) => {
  const projectKey = getProjectKey(request);

  // Recompute on the server so a forged score can never be stored.
  const snapshot = buildReleaseSnapshot(await analyseProject(projectKey));

  await saveReleaseSnapshot(snapshot);
  return {
    snapshot,
    history: analyseReleaseHistory(await getReleaseHistory(projectKey)),
  };
});

resolver.define('getReleaseHistory', async (request) => {
  const projectKey = getProjectKey(request);
  return analyseReleaseHistory(await getReleaseHistory(projectKey));
});

export const handler = resolver.getDefinitions();
