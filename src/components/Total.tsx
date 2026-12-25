import React from 'react';
import { Typography } from '@mui/material';
import CircularProgressWithLabel from './CircularProgressWithLabel';
import { turnoutPercentage, type Tally } from '../domain/tally';

interface TotalCountProps {
  tally: Tally;
}

const TotalCount: React.FC<TotalCountProps> = ({ tally }) => {
  return (
    <div style={{ display: 'flex', alignItems: 'center' }}>
      <CircularProgressWithLabel value={turnoutPercentage(tally)} />
      <Typography
        variant="caption"
        component="div"
        color="text.secondary"
        ml={1}
      >
        {`Votaron ${tally.entries.length} de ${tally.electors} electores`}
      </Typography>
    </div>
  );
};

export default TotalCount;
