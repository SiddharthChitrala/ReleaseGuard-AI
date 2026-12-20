import React from 'react';
import { Heading, Text, Inline, Badge } from '@forge/react';

const Header = ({ projectKey }) => {
  return (
    <Inline alignBlock="center" spread="space-between">
      <Heading as="h1">ReleaseGuard AI</Heading>
      <Badge appearance="discovery">{projectKey}</Badge>
      <Text>Release Intelligence</Text>
    </Inline>
  );
};

export default Header;
