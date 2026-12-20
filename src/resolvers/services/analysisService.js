import { getProjectIssues } from './jiraService.js';
import { analyseProjectRisks } from '../engines/riskEngine.js';
import { calculateReadiness } from '../engines/readinessEngine.js';
import { generateRecommendations } from '../engines/recommendationEngine.js';
import { analyseDependencies } from '../engines/dependencyEngine.js';

// Runs the full analysis pipeline for one project:
//   Jira issues -> risk scores -> readiness -> recommendations -> dependencies
// Every resolver that needs analysis calls this one function, so the dashboard,
// the PDF report and saved snapshots can never disagree with each other.
export async function analyseProject(projectKey) {
  const issues = await getProjectIssues(projectKey);
  const analysis = analyseProjectRisks(issues);
  const readiness = calculateReadiness(analysis);
  const recommendations = generateRecommendations(analysis, readiness);
  const dependencies = analyseDependencies(issues);

  return {
    projectKey,
    fetchedAt: new Date().toISOString(),
    ...analysis,
    readiness,
    recommendations,
    dependencies,
  };
}
