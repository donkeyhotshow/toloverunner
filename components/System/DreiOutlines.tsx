import React from 'react';
import { Outlines as DreiOutlines } from '@react-three/drei';

type OutlinesProps = React.ComponentProps<typeof DreiOutlines>;

const Outlines: React.FC<Record<string, unknown>> = (props) =>
  React.createElement(DreiOutlines, props as OutlinesProps);

export default Outlines;
