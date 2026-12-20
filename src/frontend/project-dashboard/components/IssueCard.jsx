import React from 'react';
import { Box, Stack, Inline, Text, Strong, Badge } from '@forge/react';

const IssueCard = ({ issue }) => {
  const appearance =
    issue.riskLevel === 'Critical' ? 'danger' :
    issue.riskLevel === 'High' ? 'warning' :
    'discovery';

  return (
    <Box padding="space.200" backgroundColor="color.background.neutral">
      <Stack space="space.100">
        <Inline alignBlock="center" spread="space-between">
          <Strong>{issue.key}</Strong>
          <Badge appearance={appearance}>
            {issue.riskLevel}
          </Badge>
        </Inline>

        <Text>{issue.summary}</Text>
        <Text>Risk score: {issue.riskScore}/100</Text>

        {(issue.riskReasons || []).map((reason) => (
          <Text key={reason}>• {reason}</Text>
        ))}
      </Stack>
    </Box>
  );
};

export default IssueCard;
