import React from 'react';
import {
  Box,
  Stack,
  Inline,
  Text,
  Strong,
  Badge
} from '@forge/react';

const IssueList = ({ issues = [] }) => {
  if (!issues.length) {
    return <Text>No Jira issues available.</Text>;
  }

  return (
    <Stack space="space.200">
      {issues.map((issue) => (
        <Box
          key={issue.key}
          padding="space.200"
          backgroundColor="color.background.neutral"
        >
          <Stack space="space.100">
            <Inline alignBlock="center" spread="space-between">
              <Strong>{issue.key}</Strong>
              <Badge appearance="discovery">
                {issue.status}
              </Badge>
            </Inline>

            <Text>{issue.summary}</Text>

            <Inline space="space.200" shouldWrap>
              <Text>Priority: {issue.priority}</Text>
              <Text>Assignee: {issue.assignee}</Text>
              <Text>Risk: {issue.riskScore}/100</Text>
            </Inline>
          </Stack>
        </Box>
      ))}
    </Stack>
  );
};

export default IssueList;
