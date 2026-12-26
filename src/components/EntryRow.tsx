import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { Box, IconButton, Typography } from '@mui/material';
import { copy } from '../copy';
import { type Entry } from '../domain/tally';

interface EntryRowProps {
  entry: Entry;
  page?: number;
  onRemove: (orden: number) => void;
}

export default function EntryRow({ entry, page, onRemove }: EntryRowProps) {
  return (
    <>
      <Typography
        component="span"
        className="tabular-nums"
        sx={{
          bgcolor: 'action.hover',
          color: 'text.primary',
          borderRadius: 1,
          fontWeight: 750,
          fontSize: '0.875rem',
          px: 1,
          py: 0.5,
          minWidth: 72,
          textAlign: 'center',
        }}
      >
        {copy.orderBadge(entry.orden)}
      </Typography>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          flex: 1,
          columnGap: 1.5,
          color: 'text.secondary',
        }}
      >
        {page !== undefined && (
          <Typography variant="body2" className="tabular-nums">
            {copy.shortPage(page)}
          </Typography>
        )}
        {entry.at !== undefined && (
          <Typography variant="body2" component="time" className="tabular-nums">
            {copy.time(entry.at)}
          </Typography>
        )}
      </Box>
      <IconButton
        aria-label={copy.removeOrder(entry.orden)}
        onClick={() => onRemove(entry.orden)}
        color="error"
      >
        <DeleteOutlineIcon fontSize="small" />
      </IconButton>
    </>
  );
}
