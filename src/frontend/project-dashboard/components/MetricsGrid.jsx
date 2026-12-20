import React from 'react';
import { Box, Inline, Heading, Text } from '@forge/react';

const MetricsGrid = ({ data }) => {
  const metrics = [
    { label: 'Total Issues', value: data.totalIssues },
    { label: 'Unresolved', value: data.unresolvedIssues },
    { label: 'Critical Risks', value: data.criticalIssues },
    { label: 'High Risks', value: data.highIssues },
  ];

  return (
    <Inline space="space.200" shouldWrap>
      {metrics.map((metric) => (
        <Box
          key={metric.label}
          padding="space.200"
          backgroundColor="color.background.neutral"
        >
          <Text>{metric.label}</Text>
          <Heading as="h2">{metric.value ?? 0}</Heading>
        </Box>
      ))}
    </Inline>
  );
};

export default MetricsGrid;
