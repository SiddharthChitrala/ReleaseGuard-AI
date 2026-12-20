import React from 'react';
import { Box, Heading, Stack, Text } from '@forge/react';

const ExplanationCard = ({ explanation }) => (
  <Box padding="space.200" backgroundColor="color.background.neutral">
    <Stack space="space.100">
      <Heading as="h3">Why this readiness result?</Heading>
      <Text>{explanation?.readinessNarrative ||
        'No explanation is available.'}</Text>
      <Text>{explanation?.historicalNarrative}</Text>
    </Stack>
  </Box>
);

export default ExplanationCard;
