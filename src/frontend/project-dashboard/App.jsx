import React, { useCallback, useEffect, useState } from 'react';
import { invoke } from '@forge/bridge';
import {
  Button,
  Heading,
  SectionMessage,
  Spinner,
  Stack,
  Text,
  Inline,
  Link,
  CodeBlock,
} from '@forge/react';

import Header from './components/Header';
import ReadinessCard from './components/ReadinessCard';
import MetricsGrid from './components/MetricsGrid';
import IssueCard from './components/IssueCard';
import IssueList from './components/IssueList';
import RecommendationCard from './components/RecommendationCard';
import DependencyList from './components/DependencyList';
import ExplanationCard from './components/ExplanationCard';
import RiskBreakdown from './components/RiskBreakdown';
import ActionPlan from './components/ActionPlan';

// The project is decided by Forge on the server (from the page the app is
// shown on), so no project key is sent from here.

const ErrorMessage = ({ message }) =>
  message ? (
    <SectionMessage appearance="error">
      <Text>{message}</Text>
    </SectionMessage>
  ) : null;

const App = () => {
  const [data, setData] = useState(null);
  const [history, setHistory] = useState(null);
  const [loading, setLoading] = useState(true);
  // Separate error states: a failed snapshot or report must NOT hide the
  // dashboard, only a failed dashboard load does.
  const [loadError, setLoadError] = useState('');
  const [snapshotError, setSnapshotError] = useState('');
  const [reportError, setReportError] = useState('');
  const [report, setReport] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [snapshotLoading, setSnapshotLoading] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError('');
      const result = await invoke('getProjectData');
      setData(result);
      setHistory(result.historyAnalysis || null);
    } catch (err) {
      setLoadError(err.message || 'Dashboard loading failed.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const saveSnapshot = async () => {
    try {
      setSnapshotLoading(true);
      setSnapshotError('');
      // The server recomputes the analysis itself, so nothing is sent.
      const result = await invoke('saveReleaseSnapshot');
      setHistory(result.history);
    } catch (err) {
      setSnapshotError(err.message || 'Unable to save release snapshot.');
    } finally {
      setSnapshotLoading(false);
    }
  };

  const downloadReport = async () => {
    try {
      setReportLoading(true);
      setReportError('');
      setReport(await invoke('generateReleaseReport'));
    } catch (err) {
      setReportError(err.message || 'Unable to generate release report.');
    } finally {
      setReportLoading(false);
    }
  };

  if (loading) {
    return (
      <Stack space="space.200">
        <Spinner size="large" />
        <Text>Analysing Jira project...</Text>
      </Stack>
    );
  }

  if (loadError || !data) {
    return (
      <Stack space="space.200">
        <ErrorMessage message={loadError || 'No analysis data was returned.'} />
        <Button onClick={loadDashboard}>Retry</Button>
      </Stack>
    );
  }

  return (
    <Stack space="space.300">
      <Header projectKey={data.projectKey} />

      <Heading as="h2">Release Overview</Heading>
      <ReadinessCard readiness={data.readiness} />
      <ExplanationCard explanation={data.explanation} />
      <RiskBreakdown explanation={data.explanation} />
      <ActionPlan explanation={data.explanation} />

      <Heading as="h2">Project Metrics</Heading>
      <MetricsGrid data={data} />

      <Heading as="h2">All Project Issues</Heading>
      <IssueList issues={data.issues} />

      <Heading as="h2">High-Risk Issues</Heading>
      {data.highRiskIssues?.length > 0 ? (
        <Stack space="space.200">
          {data.highRiskIssues.map((issue) => (
            <IssueCard key={issue.key} issue={issue} />
          ))}
        </Stack>
      ) : (
        <Text>No high-risk issues identified.</Text>
      )}

      <Heading as="h2">Recommendations</Heading>
      {data.recommendations?.length > 0 ? (
        <Stack space="space.200">
          {data.recommendations.map((item, index) => (
            <RecommendationCard
              key={`${item.title}-${index}`}
              recommendation={item}
            />
          ))}
        </Stack>
      ) : (
        <Text>No recommendations available.</Text>
      )}

      <Heading as="h2">Dependency Analysis</Heading>
      <Inline space="space.200">
        <Text>Total: {data.dependencies?.totalDependencies ?? 0}</Text>
        <Text>Unresolved: {data.dependencies?.unresolvedDependencies ?? 0}</Text>
      </Inline>
      <DependencyList data={data.dependencies} />

      <Text>Last analysed: {data.fetchedAt}</Text>

      <Heading as="h2">Historical Release Analytics</Heading>
      <ErrorMessage message={snapshotError} />
      <Inline space="space.200">
        <Button isDisabled={snapshotLoading} onClick={saveSnapshot}>
          {snapshotLoading ? 'Saving snapshot...' : 'Save Release Snapshot'}
        </Button>
      </Inline>
      {history ? (
        <Stack space="space.100">
          <Text>Trend: {history.trend}</Text>
          <Text>
            Readiness change:{' '}
            {history.readinessChange === null
              ? 'Insufficient Data'
              : history.readinessChange}
          </Text>
          <Text>
            Unresolved issue change:{' '}
            {history.unresolvedChange === null
              ? 'Insufficient Data'
              : history.unresolvedChange}
          </Text>
          {(history.snapshots || []).slice(-10).map((snapshot) => (
            <Text key={snapshot.id}>
              {snapshot.createdAt}: {snapshot.readinessScore}/100
            </Text>
          ))}
        </Stack>
      ) : (
        <Text>No release history available.</Text>
      )}

      <Heading as="h2">Release Report</Heading>
      <ErrorMessage message={reportError} />
      <Button isDisabled={reportLoading} onClick={downloadReport}>
        {reportLoading ? 'Generating report...' : 'Generate PDF report'}
      </Button>
      {report && (
        <Stack space="space.200">
          <Link
            href={`data:${report.mimeType};base64,${report.base64}`}
            openNewTab
          >
            Open {report.fileName}
          </Link>
          <Text>
            If the PDF link does not open in your browser, copy the report text
            below instead.
          </Text>
          <Heading as="h3">Copyable report text</Heading>
          <CodeBlock text={report.text} language="text" shouldWrapLongLines />
        </Stack>
      )}

      <Button onClick={loadDashboard}>Refresh Analysis</Button>
    </Stack>
  );
};

export default App;
