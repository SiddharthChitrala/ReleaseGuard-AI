import React from 'react';
import { Box, Heading, Stack, Text } from '@forge/react';

const ActionPlan = ({ explanation }) => (
  <Box padding="space.200" backgroundColor="color.background.neutral">
    <Stack space="space.100">
      <Heading as="h3">Evidence-Based Action Plan</Heading>
      {(explanation?.actionPlan || []).map((action, index) => (
        <Stack key={`${action.title}-${index}`} space="space.050">
          <Text>
            {action.priority} - {action.title}
          </Text>
          <Text>{action.description}</Text>
          {action.issueKeys?.length > 0 && (
            <Text>Evidence: {action.issueKeys.join(', ')}</Text>
          )}
        </Stack>
      ))}
    </Stack>
  </Box>
);

export default ActionPlan;
