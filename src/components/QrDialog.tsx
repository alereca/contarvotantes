import { useId } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Typography,
} from '@mui/material';
import { copy } from '../copy';

export interface QrCode {
  svg: string;
  mesa: string;
  turnout: string;
  time: string;
}

export default function QrDialog({
  code: { svg, mesa, turnout, time },
  onClose,
}: {
  code: QrCode;
  onClose: () => void;
}) {
  const heading = useId();
  const description = useId();
  return (
    <Dialog
      className="no-print"
      open
      fullWidth
      maxWidth="xs"
      onClose={onClose}
      aria-labelledby={heading}
      aria-describedby={description}
    >
      <DialogTitle id={heading} sx={{ overflowWrap: 'anywhere' }}>
        {mesa}
      </DialogTitle>
      <DialogContent dividers sx={{ textAlign: 'center' }}>
        {/* Black on white in both themes, because readers need the contrast. */}
        <Box
          component="img"
          alt={copy.qr.image(`${mesa}. ${turnout}`)}
          src={`data:image/svg+xml,${encodeURIComponent(svg)}`}
          sx={{
            display: 'block',
            width: '100%',
            maxWidth: 320,
            aspectRatio: '1',
            mx: 'auto',
            bgcolor: '#FFFFFF',
            borderRadius: 1,
            imageRendering: 'pixelated',
          }}
        />
        <Typography fontWeight={750} className="tabular-nums" sx={{ mt: 1.5 }}>
          {turnout}
        </Typography>
        <Typography
          variant="body2"
          color="text.secondary"
          className="tabular-nums"
        >
          {time}
        </Typography>
        <DialogContentText id={description} variant="body2" sx={{ mt: 1.5 }}>
          {copy.qr.showHint}
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{copy.close}</Button>
      </DialogActions>
    </Dialog>
  );
}
