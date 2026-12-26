import { Box, CircularProgress, Typography } from '@mui/material';
import { copy } from '../copy';

function CircularProgressWithLabel(props: { value: number }) {
  const size = 96;
  const thickness = 4.5;
  return (
    <Box sx={{ position: 'relative', display: 'inline-flex', flexShrink: 0 }}>
      <CircularProgress
        aria-hidden="true"
        variant="determinate"
        size={size}
        thickness={thickness}
        value={100}
        sx={{ position: 'absolute', color: 'divider' }}
      />
      <CircularProgress
        aria-label={copy.turnout}
        variant="determinate"
        size={size}
        thickness={thickness}
        value={props.value}
        color="success"
        sx={{ '& circle': { strokeLinecap: 'round' } }}
      />
      <Box
        sx={{
          top: 0,
          left: 0,
          bottom: 0,
          right: 0,
          position: 'absolute',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Typography
          className="tabular-nums"
          sx={{
            fontSize: '1.125rem',
            fontWeight: 780,
            letterSpacing: '-0.05em',
          }}
        >
          {copy.percent(props.value)}
        </Typography>
      </Box>
    </Box>
  );
}

export default CircularProgressWithLabel;
