import React from 'react';
import {
  Box,
  Stack,
  Inline,
  Heading,
  Text,
  Badge
} from '@forge/react';

const RecommendationCard = ({ recommendation }) => {
  const appearance =
    recommendation.priority === 'Critical' ? 'danger' :
    recommendation.priority === 'High' ? 'warning' :
    'discovery';

  return (
    <Box padding="space.200" backgroundColor="color.background.neutral">
      <Stack space="space.100">
        <Inline alignBlock="center" space="space.100">
          <Badge appearance={appearance}>
            {recommendation.priority}
          </Badge>
          <Heading as="h3">
            {recommendation.title}
          </Heading>
        </Inline>

        <Text>{recommendation.description}</Text>

        {recommendation.issueKeys?.length > 0 && (
          <Text>
            Related issues: {recommendation.issueKeys.join(', ')}
          </Text>
        )}
      </Stack>
    </Box>
  );
};

export default RecommendationCard;
