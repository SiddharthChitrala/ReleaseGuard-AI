import React from 'react';
import { Box, Heading, Stack, Text } from '@forge/react';

const RiskBreakdown = ({ explanation }) => (
  <Box padding="space.200" backgroundColor="color.background.neutral">
    <Stack space="space.100">
      <Heading as="h3">Risk Evidence</Heading>
      {(explanation?.riskEvidence || []).map((risk) => (
        <Text key={risk.level}>
          {risk.level}: {risk.count}
          {risk.issueKeys?.length > 0
            ? ` (${risk.issueKeys.join(', ')})`
            : ''}
        </Text>
      ))}
      {(explanation?.dependencyEvidence || []).map((dependency) => (
        <Text key={`${dependency.blockerKey}-${dependency.blockedKey}`}>
          {dependency.text}
        </Text>
      ))}
    </Stack>
  </Box>
);

export default RiskBreakdown;
