import { useEffect, useId, useRef } from 'react';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import { Box, Paper, Stack, Typography } from '@mui/material';
import { copy } from '../copy';
import { padronPage, type Entry, type Tally } from '../domain/tally';
import EntryRow from './EntryRow';

interface PadronViewProps {
  tally: Tally;
  focusRequest: { orden: number } | null;
  onRemove: (orden: number) => void;
}

export default function PadronView({
  tally,
  focusRequest,
  onRemove,
}: PadronViewProps) {
  const heading = useId();
  const section = useRef<HTMLElement>(null);
  const selected = useRef<HTMLLIElement>(null);
  const pages = new Map<number, Entry[]>();

  for (const entry of tally.entries) {
    const page = padronPage(entry.orden, tally.perPage);
    const entries = pages.get(page);
    if (entries) entries.push(entry);
    else pages.set(page, [entry]);
  }

  useEffect(() => {
    if (!focusRequest) return;
    const destination = selected.current ?? section.current;
    destination?.focus({ preventScroll: true });
    destination?.scrollIntoView?.({ block: 'nearest' });
  }, [focusRequest]);

  return (
    <Paper
      ref={section}
      component="section"
      tabIndex={-1}
      aria-labelledby={heading}
      variant="outlined"
      sx={{ p: { xs: 2, md: 2.5 }, scrollMarginBottom: { xs: 80, md: 16 } }}
    >
      <Stack direction="row" gap={1} alignItems="center">
        <MenuBookOutlinedIcon color="primary" fontSize="small" />
        <Typography id={heading} variant="h2" component="h2">
          {copy.padronTitle}
        </Typography>
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
        {copy.padronHint}
      </Typography>
      {pages.size === 0 ? (
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ mt: 2, p: 2, bgcolor: 'action.hover', borderRadius: 1 }}
        >
          {copy.padronEmpty}
        </Typography>
      ) : (
        <Stack spacing={1.5} sx={{ mt: 2 }}>
          {[...pages]
            .sort(([a], [b]) => a - b)
            .map(([page, entries]) => (
              <Box
                key={page}
                sx={{
                  border: 1,
                  borderColor: 'divider',
                  borderRadius: 1,
                  overflow: 'hidden',
                }}
              >
                <Typography
                  variant="h3"
                  component="h3"
                  className="tabular-nums"
                  sx={{ bgcolor: 'action.hover', px: 1.5, py: 1 }}
                >
                  {copy.page(page)}
                </Typography>
                <Box component="ul" sx={{ p: 0, m: 0, listStyle: 'none' }}>
                  {entries.map((entry) => (
                    <Stack
                      key={entry.orden}
                      ref={
                        focusRequest?.orden === entry.orden
                          ? selected
                          : undefined
                      }
                      tabIndex={-1}
                      component="li"
                      direction="row"
                      alignItems="center"
                      gap={1.5}
                      sx={{
                        pl: 1.5,
                        pr: 0.5,
                        borderTop: 1,
                        borderColor: 'divider',
                        scrollMarginBottom: { xs: 80, md: 16 },
                        '&:focus': {
                          outline: '2px solid',
                          outlineColor: 'primary.main',
                          outlineOffset: -2,
                          bgcolor: 'action.selected',
                        },
                      }}
                    >
                      <EntryRow entry={entry} onRemove={onRemove} />
                    </Stack>
                  ))}
                </Box>
              </Box>
            ))}
        </Stack>
      )}
    </Paper>
  );
}
