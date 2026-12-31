import React from 'react';
import { Outlines as DreiOutlines } from '@react-three/drei';

type OutlinesProps = React.ComponentProps<typeof DreiOutlines>;

const Outlines: React.FC<OutlinesProps> = (props) => <DreiOutlines {...props} />;

export default Outlines;
