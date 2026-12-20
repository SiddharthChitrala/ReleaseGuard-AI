import React from 'react';
import {
  Box,
  Stack,
  Heading,
  Text,
  Badge,
  ProgressBar
} from '@forge/react';

// Badge colour follows the readiness status.
const STATUS_APPEARANCE = {
  Ready: 'success',
  'Mostly Ready': 'information',
  'At Risk': 'warning',
  'Not Ready': 'danger',
};

const ReadinessCard = ({ readiness }) => {
  if (!readiness || readiness.score === null) {
    return (
      <Box padding="space.300">
        <Heading as="h2">Release Readiness</Heading>
        <Text>
          Insufficient Jira data to calculate readiness.
        </Text>
      </Box>
    );
  }

  return (
    <Box padding="space.300" backgroundColor="color.background.neutral">
      <Stack space="space.200">
        <Heading as="h2">Release Readiness</Heading>

        <Heading as="h1">
          {readiness.score}/100
        </Heading>

        <Badge appearance={STATUS_APPEARANCE[readiness.status] || 'default'}>
          {readiness.status}
        </Badge>

        <ProgressBar
          value={readiness.score / 100}
          ariaLabel="Release readiness"
        />

        <Text>{readiness.explanation}</Text>
      </Stack>
    </Box>
  );
};

export default ReadinessCard;
