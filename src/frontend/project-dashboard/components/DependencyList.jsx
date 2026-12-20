import React from 'react';
import {
  Box,
  Stack,
  Inline,
  Text,
  Strong,
  Badge
} from '@forge/react';

const DependencyList = ({ data }) => {
  const items = data?.dependencies || [];

  if (!items.length) {
    return <Text>No linked blocking dependencies found.</Text>;
  }

  return (
    <Stack space="space.200">
      {items.map((item, index) => (
        <Box
          key={`${item.blockerKey}-${item.blockedKey}-${index}`}
          padding="space.200"
          backgroundColor="color.background.neutral"
        >
          <Stack space="space.100">
            <Inline alignBlock="center" spread="space-between">
              <Strong>{item.blockerKey} → {item.blockedKey}</Strong>
              <Badge appearance={item.unresolved ? 'warning' : 'success'}>
                {item.unresolved ? 'Unresolved' : 'Resolved'}
              </Badge>
            </Inline>
            <Text>Relationship: {item.relationship}</Text>
            <Text>
              {item.blockerKey} is blocking {item.blockedKey}.{' '}
              {item.blockerKey} is {item.blockerStatus}.
            </Text>
          </Stack>
        </Box>
      ))}
    </Stack>
  );
};

export default DependencyList;
