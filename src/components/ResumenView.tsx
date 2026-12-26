import { useId } from 'react';
import DonutLargeOutlinedIcon from '@mui/icons-material/DonutLargeOutlined';
import { Box, Divider, Paper, Stack, Typography } from '@mui/material';
import { copy } from '../copy';
import { type Tally } from '../domain/tally';
import CircularProgressWithLabel from './CircularProgressWithLabel';

export default function ResumenView({ tally }: { tally: Tally }) {
  const heading = useId();
  const voted = tally.entries.length;
  const percentage = Math.min(100, (voted / tally.electors) * 100);
  const stats = [
    { label: copy.voted, value: voted, color: 'success.main' },
    { label: copy.remaining, value: Math.max(0, tally.electors - voted) },
    { label: copy.electors, value: tally.electors },
  ];

  return (
    <Paper
      component="section"
      aria-labelledby={heading}
      variant="outlined"
      sx={{ p: { xs: 2, md: 2.5 } }}
    >
      <Stack direction="row" alignItems="center" gap={1}>
        <DonutLargeOutlinedIcon color="primary" fontSize="small" />
        <Typography id={heading} variant="h2" component="h2">
          {copy.summaryTitle}
        </Typography>
      </Stack>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems="center"
        gap={2}
        sx={{ my: 2 }}
      >
        <CircularProgressWithLabel value={percentage} />
        <Box
          component="dl"
          sx={{
            m: 0,
            width: '100%',
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: 0.75,
          }}
        >
          {stats.map(({ label, value, color }) => (
            <Box
              key={label}
              sx={{
                display: 'flex',
                flexDirection: 'column-reverse',
                justifyContent: 'flex-end',
                border: 1,
                borderColor: 'divider',
                borderRadius: 1,
                px: 0.75,
                py: 1,
                textAlign: 'center',
              }}
            >
              <Typography
                component="dt"
                variant="caption"
                color="text.secondary"
                sx={{ display: 'block', lineHeight: 1.25, minHeight: '2.5em' }}
              >
                {label}
              </Typography>
              <Typography
                component="dd"
                className="tabular-nums"
                sx={{ m: 0, color, fontSize: '1.375rem', fontWeight: 780 }}
              >
                {value}
              </Typography>
            </Box>
          ))}
        </Box>
      </Stack>
      <Divider />
      <Box
        component="dl"
        sx={{
          m: 0,
          my: 1.5,
          display: 'grid',
          gridTemplateColumns: '1fr auto',
          rowGap: 0.5,
        }}
      >
        <Typography component="dt" variant="body2" color="text.secondary">
          {copy.mesaField}
        </Typography>
        <Typography
          component="dd"
          variant="body2"
          className="tabular-nums"
          sx={{ m: 0, fontWeight: 650, overflowWrap: 'anywhere' }}
        >
          {tally.mesa || copy.noMesa}
        </Typography>
        <Typography component="dt" variant="body2" color="text.secondary">
          {copy.perPage}
        </Typography>
        <Typography
          component="dd"
          variant="body2"
          className="tabular-nums"
          sx={{ m: 0, fontWeight: 650 }}
        >
          {tally.perPage}
        </Typography>
      </Box>
      <Typography variant="caption" color="text.secondary">
        {copy.summaryNote}
      </Typography>
    </Paper>
  );
}
